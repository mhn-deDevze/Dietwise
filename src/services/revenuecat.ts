import { Platform } from 'react-native';
import Constants from 'expo-constants';
import Purchases, { type CustomerInfo, type PurchasesOffering, type PurchasesPackage } from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';
import { applyCoinPurchase, syncPremiumStatusOnServer } from './db';
import { useStore } from '../store/useStore';

const extra = Constants.expoConfig?.extra as Record<string, string | undefined> | undefined;
const RC_API_KEY = process.env.EXPO_PUBLIC_RC_API_KEY || extra?.rcApiKey || '';
const RC_APPLE_API_KEY =
  process.env.EXPO_PUBLIC_RC_APPLE_API_KEY ||
  extra?.rcAppleApiKey ||
  '';
const RC_GOOGLE_API_KEY =
  process.env.EXPO_PUBLIC_RC_GOOGLE_API_KEY ||
  extra?.rcGoogleApiKey ||
  '';
const RC_ENTITLEMENT_PRO =
  process.env.EXPO_PUBLIC_RC_ENTITLEMENT_PRO ||
  extra?.rcEntitlementPro ||
  'nutrisnap Premium';
const RC_COINS_25_PRODUCT_ID =
  process.env.EXPO_PUBLIC_RC_COINS_25_PRODUCT_ID ||
  extra?.rcCoins25ProductId ||
  'com.dietwise.wisecoins.25';
const RC_COINS_65_PRODUCT_ID =
  process.env.EXPO_PUBLIC_RC_COINS_65_PRODUCT_ID ||
  extra?.rcCoins65ProductId ||
  'com.dietwise.wisecoins.65';
const RC_COINS_175_PRODUCT_ID =
  process.env.EXPO_PUBLIC_RC_COINS_175_PRODUCT_ID ||
  extra?.rcCoins175ProductId ||
  'com.dietwise.wisecoins.175';
const RC_MONTHLY_PRODUCT_ID =
  process.env.EXPO_PUBLIC_RC_MONTHLY_PRODUCT_ID ||
  extra?.rcMonthlyProductId ||
  'monthly';
const RC_YEARLY_PRODUCT_ID =
  process.env.EXPO_PUBLIC_RC_YEARLY_PRODUCT_ID ||
  extra?.rcYearlyProductId ||
  'yearly';

let configured = false;

function getApiKeyForPlatform() {
  if (Platform.OS === 'ios') return RC_APPLE_API_KEY || RC_API_KEY;
  if (Platform.OS === 'android') return RC_GOOGLE_API_KEY || RC_API_KEY;
  return '';
}

export function revenueCatConfigured(): boolean {
  if (Platform.OS === 'web') return false;
  return Boolean(getApiKeyForPlatform());
}

export async function initRevenueCat(uid?: string): Promise<void> {
  if (Platform.OS === 'web') return;
  const apiKey = getApiKeyForPlatform();
  if (!apiKey) return;
  if (configured) return;
  await Purchases.configure({
    apiKey,
    appUserID: uid,
  });
  Purchases.setLogLevel(Purchases.LOG_LEVEL.INFO);
  configured = true;
}

async function ensureRevenueCat(uid?: string) {
  if (!configured) {
    await initRevenueCat(uid);
  }
}

export async function loginRevenueCat(uid: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureRevenueCat(uid);
  if (!configured) return;
  await Purchases.logIn(uid);
}

export async function logoutRevenueCat(): Promise<void> {
  if (Platform.OS === 'web' || !configured) return;
  await Purchases.logOut();
}

function isProEntitled(info: CustomerInfo): boolean {
  return Boolean(info.entitlements.active?.[RC_ENTITLEMENT_PRO]);
}

export async function syncPremiumFromRevenueCat(uid?: string): Promise<boolean> {
  if (Platform.OS === 'web') return useStore.getState().profile.isPremium;
  await ensureRevenueCat(uid || undefined);
  if (!configured) return useStore.getState().profile.isPremium;
  const info = await Purchases.getCustomerInfo();
  let premium = isProEntitled(info);
  // The server re-checks the entitlement with RevenueCat and is the source of truth.
  if (useStore.getState().uid) {
    try {
      premium = await syncPremiumStatusOnServer();
    } catch (e) {
      console.warn('[RevenueCat] server premium sync failed:', e instanceof Error ? e.message : e);
    }
  }
  useStore.getState().updateProfile({ isPremium: premium });
  return premium;
}

export async function getCurrentOffering(): Promise<PurchasesOffering | null> {
  if (Platform.OS === 'web') return null;
  await ensureRevenueCat(useStore.getState().uid || undefined);
  if (!configured) return null;
  const offerings = await Purchases.getOfferings();
  return offerings.current || null;
}

/** Offering that holds the WiseCoin packs (separate from the subscription paywall). */
const RC_COINS_OFFERING = process.env.EXPO_PUBLIC_RC_COINS_OFFERING || 'wisecoins_store';

export async function getCoinOffering(): Promise<PurchasesOffering | null> {
  if (Platform.OS === 'web') return null;
  await ensureRevenueCat(useStore.getState().uid || undefined);
  if (!configured) return null;
  const offerings = await Purchases.getOfferings();
  return offerings.all?.[RC_COINS_OFFERING] || offerings.current || null;
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<CustomerInfo | null> {
  if (Platform.OS === 'web') return null;
  await ensureRevenueCat(useStore.getState().uid || undefined);
  if (!configured) return null;
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return customerInfo;
}

export async function restoreRevenueCatPurchases(): Promise<CustomerInfo | null> {
  if (Platform.OS === 'web') return null;
  await ensureRevenueCat(useStore.getState().uid || undefined);
  if (!configured) return null;
  return await Purchases.restorePurchases();
}

export function entitlementId(): string {
  return RC_ENTITLEMENT_PRO;
}

export async function getCustomerInfo(uid?: string): Promise<CustomerInfo | null> {
  if (Platform.OS === 'web') return null;
  await ensureRevenueCat(uid || useStore.getState().uid || undefined);
  if (!configured) return null;
  return Purchases.getCustomerInfo();
}

export async function isPremiumEntitlementActive(uid?: string): Promise<boolean> {
  const info = await getCustomerInfo(uid);
  if (!info) return false;
  return isProEntitled(info);
}

export async function getSubscriptionPackages(): Promise<{
  monthly?: PurchasesPackage;
  yearly?: PurchasesPackage;
}> {
  const offering = await getCurrentOffering();
  if (!offering) return {};
  const byProductId = (id: string) =>
    offering.availablePackages.find((p) => p.product.identifier === id);
  return {
    monthly:
      byProductId(RC_MONTHLY_PRODUCT_ID) ||
      offering.monthly ||
      offering.availablePackages.find((p) => p.packageType === 'MONTHLY'),
    yearly:
      byProductId(RC_YEARLY_PRODUCT_ID) ||
      offering.annual ||
      offering.availablePackages.find((p) => p.packageType === 'ANNUAL'),
  };
}

export async function presentRevenueCatPaywallIfNeeded(uid?: string): Promise<PAYWALL_RESULT | null> {
  if (Platform.OS === 'web') return null;
  await ensureRevenueCat(uid || useStore.getState().uid || undefined);
  if (!configured) return null;
  return RevenueCatUI.presentPaywallIfNeeded({
    requiredEntitlementIdentifier: RC_ENTITLEMENT_PRO,
    displayCloseButton: true,
  });
}

export async function presentRevenueCatPaywall(): Promise<PAYWALL_RESULT | null> {
  if (Platform.OS === 'web') return null;
  await ensureRevenueCat(useStore.getState().uid || undefined);
  if (!configured) return null;
  return RevenueCatUI.presentPaywall({ displayCloseButton: true });
}

export async function presentCustomerCenter(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureRevenueCat(useStore.getState().uid || undefined);
  if (!configured) return false;
  await RevenueCatUI.presentCustomerCenter();
  return true;
}

function getCoinProductId(target: 25 | 65 | 175): string {
  if (target === 25) return RC_COINS_25_PRODUCT_ID;
  if (target === 65) return RC_COINS_65_PRODUCT_ID;
  return RC_COINS_175_PRODUCT_ID;
}

export function findPackageForCoinAmount(offering: PurchasesOffering | null, amount: 25 | 65 | 175): PurchasesPackage | null {
  const productId = getCoinProductId(amount);
  if (!offering || !productId) return null;
  return offering.availablePackages.find((p) => p.product.identifier === productId) || null;
}

export type CoinSyncResult = {
  synced: number;
  failed: number;
  lastError?: string;
};

export async function syncCoinTransactionsToBackend(info: CustomerInfo): Promise<CoinSyncResult> {
  const txs = info.nonSubscriptionTransactions || [];
  let synced = 0;
  let failed = 0;
  let lastError: string | undefined;

  for (const tx of txs) {
    try {
      const res = await applyCoinPurchase(tx.transactionIdentifier, tx.productIdentifier);
      if (res.nutriCoins !== undefined) {
        useStore.getState().updateProfile({ nutriCoins: res.nutriCoins });
      }
      if (res.applied) synced += 1;
    } catch (e: unknown) {
      failed += 1;
      lastError = e instanceof Error ? e.message : 'Coin sync failed';
      console.warn('[RevenueCat] coin sync failed:', tx.productIdentifier, lastError);
    }
  }

  return { synced, failed, lastError };
}

/** Sync premium + coin IAP state after login, purchase, or restore. */
export async function syncRevenueCatState(uid?: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureRevenueCat(uid || useStore.getState().uid || undefined);
  if (!configured) return;
  const info = await Purchases.getCustomerInfo();
  await syncCoinTransactionsToBackend(info);
  await syncPremiumFromRevenueCat(uid);
}


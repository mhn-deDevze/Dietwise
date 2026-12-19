import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Image,
  Alert,
  Platform,
} from 'react-native';
import { Text } from '../src/components/AppText';
import Constants from 'expo-constants';
import RevenueCatUI from 'react-native-purchases-ui';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeGoBack } from '../src/utils/navigation';
import { typography, spacing, shadows, darkColors, brand, fonts } from '../src/theme';
import { Sage } from '../src/components/Sage';
import { useStore } from '../src/store/useStore';
import {
  getCurrentOffering,
  getSubscriptionPackages,
  purchasePackage,
  restoreRevenueCatPurchases,
  revenueCatConfigured,
  getCustomerInfo,
  syncCoinTransactionsToBackend,
  syncPremiumFromRevenueCat,
  presentRevenueCatPaywall,
  presentCustomerCenter,
} from '../src/services/revenuecat';
import { getPrivacyPolicyUrl, getTermsOfServiceUrl } from '../src/config/legal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function PaywallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // The paywall always uses the Forest (premium dark) palette.
  const c = darkColors;
  const loadUserData = useStore((s) => s.loadUserData);
  const [isLoadingPurchase, setIsLoadingPurchase] = useState(false);
  const [availablePackages, setAvailablePackages] = useState<any[]>([]);
  const [packagesByType, setPackagesByType] = useState<{ monthly?: any; yearly?: any }>({});
  const [triedNativePaywall, setTriedNativePaywall] = useState(false);

  const features = [
    { key: 'feature1', icon: 'infinite', desc: t('paywall.feature1') },
    { key: 'feature2', icon: 'time', desc: t('paywall.feature2') },
    { key: 'feature3', icon: 'pulse', desc: t('paywall.feature3') },
    { key: 'feature5', icon: 'download', desc: t('paywall.feature5') }, // CSV export
  ];

  const plans = [
    {
      key: 'monthly',
      label: t('paywall.monthly'),
      price: '',
      period: t('paywall.perMonth'),
      badge: null,
    },
    {
      key: 'yearly',
      label: t('paywall.yearly'),
      price: '',
      period: t('paywall.perYear'),
      badge: t('paywall.bestValue', { defaultValue: 'Best value' }),
      savings: null as string | null,
    },
  ];

  const [selectedPlan, setSelectedPlan] = React.useState('yearly');

  useEffect(() => {
    const loadOfferings = async () => {
      if (!revenueCatConfigured()) return;
      try {
        const current = await getCurrentOffering();
        setAvailablePackages(current?.availablePackages || []);
        const mapped = await getSubscriptionPackages();
        setPackagesByType(mapped);
      } catch {
        setAvailablePackages([]);
        setPackagesByType({});
      }
    };
    void loadOfferings();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || triedNativePaywall || !revenueCatConfigured()) return;
    setTriedNativePaywall(true);
    void (async () => {
      try {
        const result = await presentRevenueCatPaywall();
        if (result) {
          const info = await getCustomerInfo();
          if (info) await syncCoinTransactionsToBackend(info);
          await syncPremiumFromRevenueCat();
          await loadUserData();
          safeGoBack(router, '/(tabs)');
        }
      } catch {
        // Keep custom paywall fallback visible.
      }
    })();
  }, [triedNativePaywall, loadUserData, router]);

  const getPlanPriceLabel = (key: 'monthly' | 'yearly', fallbackPrice: string): string => {
    const fromMapped = key === 'yearly' ? packagesByType.yearly : packagesByType.monthly;
    if (fromMapped?.product?.priceString) return String(fromMapped.product.priceString);
    const fallbackType = key === 'yearly' ? 'ANNUAL' : 'MONTHLY';
    const fallbackPackage = availablePackages.find((p) => p.packageType === fallbackType);
    if (fallbackPackage?.product?.priceString) return String(fallbackPackage.product.priceString);
    // Never show a hard-coded price: the store's localized price is required.
    return fallbackPrice || '…';
  };

  const handleSubscribe = async () => {
    if (!revenueCatConfigured()) {
      Alert.alert(
        'Purchase Not Configured',
        'RevenueCat API key is missing for this platform. Add EXPO_PUBLIC_RC_APPLE_API_KEY / EXPO_PUBLIC_RC_GOOGLE_API_KEY.'
      );
      return;
    }
    const targetPackage = selectedPlan === 'yearly' ? packagesByType.yearly : packagesByType.monthly;

    const fallbackType = selectedPlan === 'yearly' ? 'ANNUAL' : 'MONTHLY';
    const resolvedPackage =
      targetPackage || availablePackages.find((p) => p.packageType === fallbackType);
    if (!resolvedPackage) {
      Alert.alert('Plan Not Available', 'Selected plan package is not available in RevenueCat offering.');
      return;
    }
    setIsLoadingPurchase(true);
    try {
      const info = await purchasePackage(resolvedPackage);
      if (!info) {
        Alert.alert('Purchase Failed', 'Could not complete purchase.');
        return;
      }
      await syncCoinTransactionsToBackend(info);
      const isPremium = await syncPremiumFromRevenueCat();
      await loadUserData();
      if (isPremium) {
        Alert.alert('Success', 'Premium activated successfully.');
        safeGoBack(router, '/(tabs)');
      } else {
        Alert.alert('Pending', 'Purchase finished but premium entitlement is not active yet.');
      }
    } catch (e: any) {
      if (!e?.userCancelled) {
        Alert.alert('Purchase Failed', e?.message || 'Could not complete purchase.');
      }
    } finally {
      setIsLoadingPurchase(false);
    }
  };

  const handleRestore = async () => {
    try {
      if (!revenueCatConfigured()) {
        Alert.alert(
          'Restore Unavailable',
          'RevenueCat API key is missing for this platform.'
        );
        return;
      }
      const info = await restoreRevenueCatPurchases();
      if (info) {
        await syncCoinTransactionsToBackend(info);
      }
      const isPremium = await syncPremiumFromRevenueCat();
      await loadUserData();
      if (isPremium) {
        Alert.alert('Restored', 'Your premium access is active.');
      } else {
        Alert.alert('No Purchase Found', 'No previous premium purchase was found for this account.');
      }
    } catch {
      Alert.alert('Restore Failed', 'Could not restore purchases right now. Please try again.');
    }
  };

  const handleNativePaywall = async () => {
    try {
      const result = await presentRevenueCatPaywall();
      if (result) {
        const info = await getCustomerInfo();
        if (info) {
          const coinSync = await syncCoinTransactionsToBackend(info);
          if (coinSync.failed > 0 && coinSync.lastError) {
            console.warn('Coin sync after paywall:', coinSync.lastError);
          }
        }
        await syncPremiumFromRevenueCat();
        await loadUserData();
      }
    } catch {
      Alert.alert('Paywall Failed', 'Could not open RevenueCat paywall right now.');
    }
  };

  const handleCustomerCenter = async () => {
    try {
      const shown = await presentCustomerCenter();
      if (!shown) {
        Alert.alert('Unavailable', 'Customer Center is not available on this platform.');
      }
    } catch {
      Alert.alert('Unavailable', 'Could not open Customer Center right now.');
    }
  };

  const handleDismiss = () => {
    safeGoBack(router, '/(tabs)');
  };

  const handlePurchaseCompleted = async (customerInfo: any) => {
    try {
      await syncCoinTransactionsToBackend(customerInfo);
      const isPremium = await syncPremiumFromRevenueCat();
      await loadUserData();
      if (isPremium) {
        Alert.alert('Success', 'Premium activated successfully.');
        safeGoBack(router, '/(tabs)');
      }
    } catch (e: any) {
      console.error('[Paywall] Error after native purchase:', e);
    }
  };

  const handleRestoreCompleted = async (customerInfo: any) => {
    try {
      await syncCoinTransactionsToBackend(customerInfo);
      const isPremium = await syncPremiumFromRevenueCat();
      await loadUserData();
      if (isPremium) {
        Alert.alert('Restored', 'Your premium access is active.');
        safeGoBack(router, '/(tabs)');
      } else {
        Alert.alert('No Purchase Found', 'No previous premium purchase was found.');
      }
    } catch (e: any) {
      console.error('[Paywall] Error after restore:', e);
    }
  };

  const openLegal = async (path: 'terms' | 'privacy') => {
    const url = path === 'terms' ? getTermsOfServiceUrl() : getPrivacyPolicyUrl();
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      Alert.alert('Link Unavailable', 'Could not open legal page.');
    }
  };

  const ds = useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    closeButton: {
      position: 'absolute',
      top: 60,
      right: spacing.screenHorizontal,
      zIndex: 10,
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scrollContent: {
      padding: spacing.screenHorizontal,
      paddingTop: spacing['4xl'],
      paddingBottom: spacing['3xl'],
      alignItems: 'center',
    },

    // Header
    header: {
      alignItems: 'center',
      marginBottom: spacing.xl,
    },
    premiumBadge: {
      width: 108,
      height: 108,
      borderRadius: 54,
      backgroundColor: brand.zest,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.base,
    },
    title: {
      ...typography.heading1,
      color: c.textPrimary,
      textAlign: 'center',
    },
    subtitle: {
      ...typography.body,
      color: c.textSecondary,
      textAlign: 'center',
      marginTop: 6,
    },

    // Comparison card
    comparisonCard: {
      width: '100%',
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: spacing.base,
      marginBottom: spacing.xl,
      ...shadows.md,
    },
    comparisonHeader: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 0,
      marginBottom: spacing.sm,
      paddingLeft: '40%',
    },
    comparisonCol: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 6,
    },
    comparisonColPro: {
      flexDirection: 'row',
      gap: 4,
      justifyContent: 'center',
    },
    comparisonLabel: {
      ...typography.caption,
      color: c.textMuted,
      fontWeight: '600',
    },
    comparisonLabelPro: {
      ...typography.caption,
      color: brand.zest,
      fontWeight: '700',
    },
    comparisonRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    comparisonItem: {
      ...typography.bodySmall,
      color: c.textPrimary,
      width: '40%',
    },
    comparisonFree: {
      ...typography.bodySmall,
      color: c.textMuted,
      flex: 1,
      textAlign: 'center',
    },
    comparisonPro: {
      ...typography.bodySmall,
      color: c.success,
      fontWeight: '600',
      flex: 1,
      textAlign: 'center',
    },
    comparisonIconBox: {
      flex: 1,
      alignItems: 'center',
    },

    // Features
    features: {
      width: '100%',
      gap: spacing.md,
      marginBottom: spacing.xl,
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    featureIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: c.surfaceLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    featureText: {
      ...typography.body,
      color: c.textPrimary,
      flex: 1,
    },

    // Plans
    plansContainer: {
      width: '100%',
      gap: spacing.md,
      marginBottom: spacing.xl,
    },
    planCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: spacing.base,
      borderWidth: 2,
      borderColor: c.borderLight,
    },
    planCardSelected: {
      borderColor: c.navPill,
      backgroundColor: c.surface,
      ...shadows.md,
    },
    planBadge: {
      position: 'absolute',
      top: -10,
      right: 16,
      backgroundColor: c.primary,
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
    },
    planBadgeText: {
      ...typography.caption,
      color: brand.forest,
      fontWeight: '700',
    },
    planRadio: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: c.borderLight,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    planRadioSelected: {
      borderColor: c.navPill,
    },
    planRadioInner: {
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: 'transparent',
    },
    planRadioInnerActive: {
      backgroundColor: c.navPill,
    },
    planInfo: {
      flex: 1,
    },
    planLabel: {
      ...typography.body,
      color: c.textPrimary,
      fontWeight: '700',
    },
    planPrice: {
      ...typography.subtitle,
      color: c.textPrimary,
      marginTop: 2,
    },
    planPeriod: {
      ...typography.bodySmall,
      color: c.textSecondary,
      fontWeight: '400',
    },
    planSavings: {
      ...typography.caption,
      color: c.success,
      fontWeight: '600',
      marginTop: 2,
    },

    // Buttons
    subscribeButton: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: brand.zest,
      height: 58,
      borderRadius: 999,
      marginBottom: spacing.md,
    },
    subscribeText: {
      ...typography.subtitle,
      color: c.navPillText,
    },
    restoreButton: {
      paddingVertical: spacing.sm,
      marginBottom: spacing.md,
    },
    restoreText: {
      ...typography.bodySmall,
      color: c.textSecondary,
      textDecorationLine: 'underline',
    },
    renewalText: {
      fontSize: 12,
      lineHeight: 17,
      color: 'rgba(245,241,232,0.75)',
      textAlign: 'center',
      marginTop: 12,
      paddingHorizontal: 8,
    },
    linksRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    linkText: {
      ...typography.caption,
      color: c.textMuted,
    },
    linkDot: {
      color: c.textMuted,
    },
  }), [c]);

  const isExpoGo = Constants.appOwnership === 'expo' || Constants.appOwnership === 'guest';
  const showNativePaywall = Platform.OS !== 'web' && !isExpoGo && revenueCatConfigured();

  if (showNativePaywall) {
    return (
      <RevenueCatUI.Paywall
        onPurchaseCompleted={(event: any) => void handlePurchaseCompleted(event.customerInfo)}
        onRestoreCompleted={(event: any) => void handleRestoreCompleted(event.customerInfo)}
        onDismiss={handleDismiss}
      />
    );
  }

  return (
    <SafeAreaView style={ds.container}>
      {/* Close button */}
      <TouchableOpacity style={ds.closeButton} onPress={() => safeGoBack(router, '/(tabs)')}>
        <Ionicons name="close" size={28} color={c.textSecondary} />
      </TouchableOpacity>

      <ScrollView
        contentContainerStyle={ds.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={ds.header}>
          <View style={ds.premiumBadge}>
            <Sage pose="cheer" size={92} decorative />
          </View>
          <Text style={ds.title}>Unlock your Advanced AI</Text>
          <Text style={ds.subtitle}>Upgrade to Pro and tap into our highest intelligence tier.</Text>
        </View>

        {/* Free vs Pro comparison */}
        <View style={ds.comparisonCard}>
          <View style={ds.comparisonHeader}>
            <View style={ds.comparisonCol}>
              <Text style={ds.comparisonLabel}>Free Tier</Text>
            </View>
            <View style={[ds.comparisonCol, ds.comparisonColPro]}>
              <Ionicons name="diamond" size={14} color={brand.zest} />
              <Text style={ds.comparisonLabelPro}>Dietwise Premium</Text>
            </View>
          </View>

          <View style={ds.comparisonRow}>
            <Text style={ds.comparisonItem}>AI Scans</Text>
            <Text style={ds.comparisonFree}>3 <Image source={require('../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} /> each</Text>
            <Text style={ds.comparisonPro}>Unlimited*</Text>
          </View>
          <View style={ds.comparisonRow}>
            <Text style={ds.comparisonItem}>AI Engine</Text>
            <Text style={ds.comparisonFree}>Basic Model</Text>
            <Text style={ds.comparisonPro}>Advanced Reasoning</Text>
          </View>
          <View style={ds.comparisonRow}>
            <Text style={ds.comparisonItem}>NutriCoins</Text>
            <Text style={ds.comparisonFree}>Earn via streaks</Text>
            <Text style={ds.comparisonPro}>Earn via streaks</Text>
          </View>
          <View style={ds.comparisonRow}>
            <Text style={ds.comparisonItem}>Streak Freezes</Text>
            <Text style={ds.comparisonFree}>15 <Image source={require('../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} /> each</Text>
            <Text style={ds.comparisonPro}>15 <Image source={require('../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} /> each</Text>
          </View>
          <View style={ds.comparisonRow}>
            <Text style={ds.comparisonItem}>Daily Insights</Text>
            <Text style={ds.comparisonFree}>Basic</Text>
            <Text style={ds.comparisonPro}>Personal AI tips</Text>
          </View>
          <View style={ds.comparisonRow}>
            <Text style={ds.comparisonItem}>Fasting Tracker</Text>
            <View style={ds.comparisonIconBox}>
              <Ionicons name="close-circle" size={18} color={c.textMuted} />
            </View>
            <View style={ds.comparisonIconBox}>
              <Ionicons name="checkmark-circle" size={18} color={c.success} />
            </View>
          </View>
          <View style={[ds.comparisonRow, { borderBottomWidth: 0 }]}>
            <Text style={ds.comparisonItem}>Data Export</Text>
            <View style={ds.comparisonIconBox}>
              <Ionicons name="close-circle" size={18} color={c.textMuted} />
            </View>
            <View style={ds.comparisonIconBox}>
              <Ionicons name="checkmark-circle" size={18} color={c.success} />
            </View>
          </View>
        </View>

        {/* Feature list */}
        <View style={ds.features}>
          {features.map((f) => (
            <View key={f.key} style={ds.featureRow}>
              <View style={ds.featureIcon}>
                <Ionicons name={f.icon as any} size={20} color={c.primary} />
              </View>
              <Text style={ds.featureText}>{f.desc}</Text>
            </View>
          ))}
        </View>

        {/* Plans */}
        <View style={ds.plansContainer}>
          {plans.map((plan) => (
            <TouchableOpacity
              key={plan.key}
              style={[
                ds.planCard,
                selectedPlan === plan.key && ds.planCardSelected,
              ]}
              onPress={() => setSelectedPlan(plan.key)}
            >
              {plan.badge && (
                <View style={ds.planBadge}>
                  <Text style={ds.planBadgeText}>{plan.badge}</Text>
                </View>
              )}
              <Ionicons 
                name={selectedPlan === plan.key ? "radio-button-on" : "radio-button-off"} 
                size={24} 
                color={selectedPlan === plan.key ? c.navPill : c.borderLight} 
              />
              <View style={ds.planInfo}>
                <Text style={ds.planLabel}>{plan.label}</Text>
                <Text style={ds.planPrice}>
                  {getPlanPriceLabel(plan.key as 'monthly' | 'yearly', plan.price)}
                  <Text style={ds.planPeriod}> {plan.period}</Text>
                </Text>
                {plan.savings && (
                  <Text style={ds.planSavings}>{plan.savings}</Text>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Subscribe button */}
        <TouchableOpacity style={ds.subscribeButton} onPress={() => void handleSubscribe()} disabled={isLoadingPurchase}>
          <Ionicons name="sparkles" size={20} color={brand.forest} />
          <Text style={ds.subscribeText}>{isLoadingPurchase ? 'Processing...' : t('paywall.subscribe')}</Text>
        </TouchableOpacity>

        {/* Restore & Links */}
        <TouchableOpacity style={ds.restoreButton} onPress={() => void handleRestore()}>
          <Text style={ds.restoreText}>{t('paywall.restore')}</Text>
        </TouchableOpacity>
        {__DEV__ && (
          <TouchableOpacity style={ds.restoreButton} onPress={() => void handleNativePaywall()}>
            <Text style={ds.restoreText}>Open RevenueCat Paywall (dev only)</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={ds.restoreButton} onPress={() => void handleCustomerCenter()}>
          <Text style={ds.restoreText}>Manage Subscription</Text>
        </TouchableOpacity>

        <Text style={ds.renewalText}>
          {t('paywall.renewalTerms', {
            price: getPlanPriceLabel(selectedPlan as 'monthly' | 'yearly', ''),
            period: selectedPlan === 'yearly' ? t('paywall.yearUnit') : t('paywall.monthUnit'),
          })}
        </Text>

        <View style={ds.linksRow}>
          <TouchableOpacity onPress={() => void openLegal('terms')}>
            <Text style={ds.linkText}>{t('paywall.terms')}</Text>
          </TouchableOpacity>
          <Text style={ds.linkDot}>•</Text>
          <TouchableOpacity onPress={() => void openLegal('privacy')}>
            <Text style={ds.linkText}>{t('paywall.privacy')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

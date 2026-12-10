import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Image,
} from 'react-native';
import { Text } from '../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeGoBack } from '../src/utils/navigation';
import { useTheme, typography, spacing, shadows } from '../src/theme';
import { useStore } from '../src/store/useStore';
import {
  findPackageForCoinAmount,
  getCurrentOffering,
  purchasePackage,
  restoreRevenueCatPurchases,
  revenueCatConfigured,
  syncCoinTransactionsToBackend,
  syncPremiumFromRevenueCat,
} from '../src/services/revenuecat';

// ── Streak Tier Color Map ────────────────────────────────
const TIER_COLORS: Record<string, { bg: string; border: string; glow: string }> = {
  ember:   { bg: '#FF7A4515', border: '#FF7A4540', glow: '#FF7A45' },
  bronze:  { bg: '#CD7F3215', border: '#CD7F3240', glow: '#CD7F32' },
  silver:  { bg: '#C0C0C015', border: '#C0C0C040', glow: '#C0C0C0' },
  gold:    { bg: '#FFD70015', border: '#FFD70040', glow: '#FFD700' },
  diamond: { bg: '#00D4FF15', border: '#00D4FF40', glow: '#00D4FF' },
};

export default function ShopScreen() {
  const router = useRouter();
  const { colors: c } = useTheme();
  const profile = useStore((s) => s.profile);
  const streakDays = useStore((s) => s.streakDays);
  const tierInfo = useStore.getState().getStreakTierInfo();
  const tierStyle = TIER_COLORS[profile.streakTier || 'ember'] || TIER_COLORS.ember;
  const [offering, setOffering] = React.useState<any | null>(null);
  const [buyingAmount, setBuyingAmount] = React.useState<number | null>(null);

  React.useEffect(() => {
    const loadOfferings = async () => {
      if (!revenueCatConfigured()) return;
      try {
        const current = await getCurrentOffering();
        setOffering(current);
      } catch {
        setOffering(null);
      }
    };
    void loadOfferings();
  }, []);

  // ── Handlers ──────────────────────────────────────────
  const handleBuyFreeze = () => {
    if (profile.streakFreezes >= 2) {
      Alert.alert('Max Capacity 🧊', 'You can only equip 2 Streak Freezes at a time. Use one first!');
      return;
    }
    if (profile.nutriCoins < 15) {
      Alert.alert(
        'Not Enough NutriCoins 🪙',
        `You need 15 NutriCoins.\n\nYour balance: ${profile.nutriCoins} 🪙\n\nKeep your streak to earn more, or buy a coin pack below.`
      );
      return;
    }
    Alert.alert(
      'Buy Streak Freeze 🧊',
      `Protect your streak if you miss a day.\n\nCost: 15 🪙\nBalance: ${profile.nutriCoins} 🪙\nEquipped: ${profile.streakFreezes}/2`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Buy (-15 🪙)',
          onPress: () => {
            void (async () => {
              const ok = await useStore.getState().buyStreakFreeze();
              if (ok) {
                Alert.alert('Equipped! 🧊', `Streak Freeze active.\n\nRemaining balance: ${useStore.getState().profile.nutriCoins} 🪙`);
              } else {
                Alert.alert('Purchase Failed', 'Could not buy Streak Freeze. Check your NutriCoin balance and try again.');
              }
            })();
          },
        },
      ]
    );
  };

  const handleBuyCoins = (amount: number, price: string) => {
    void (async () => {
      if (!revenueCatConfigured()) {
        Alert.alert(
          'Store Not Configured',
          'RevenueCat API key is missing for this platform.'
        );
        return;
      }
      const pkg = findPackageForCoinAmount(offering, amount as 25 | 65 | 175);
      if (!pkg) {
        Alert.alert(
          'Package Missing',
          `No RevenueCat package mapped for ${amount} coins. Configure product IDs in app config.`
        );
        return;
      }
      setBuyingAmount(amount);
      try {
        const info = await purchasePackage(pkg);
        if (!info) {
          Alert.alert('Purchase Failed', 'Could not complete purchase.');
          return;
        }
        const coinSync = await syncCoinTransactionsToBackend(info);
        await syncPremiumFromRevenueCat();
        await useStore.getState().loadUserData();
        if (coinSync.failed > 0 && coinSync.synced === 0) {
          Alert.alert(
            'Coins Pending',
            coinSync.lastError || 'Purchase completed but coins could not be credited yet. Try Restore Purchases or contact support.'
          );
          return;
        }
        Alert.alert('Success! 🪙', `Your ${amount} coin pack has been applied.`);
      } catch (e: any) {
        if (!e?.userCancelled) {
          Alert.alert('Purchase Failed', e?.message || `Could not buy ${amount} coins.`);
        }
      } finally {
        setBuyingAmount(null);
      }
    })();
  };

  const handleRestorePurchases = () => {
    void (async () => {
      if (!revenueCatConfigured()) {
        Alert.alert('Restore Unavailable', 'RevenueCat is not configured for this platform.');
        return;
      }
      try {
        const info = await restoreRevenueCatPurchases();
        if (info) {
          await syncCoinTransactionsToBackend(info);
        }
        await syncPremiumFromRevenueCat();
        await useStore.getState().loadUserData();
        const { profile: p } = useStore.getState();
        if (p.isPremium) {
          Alert.alert('Restored', 'Premium and coin purchases have been synced.');
        } else if (info) {
          Alert.alert('Synced', 'Purchases synced. Coin balance updated if any packs were found.');
        } else {
          Alert.alert('No Purchases', 'No previous purchases found for this account.');
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Could not restore purchases.';
        Alert.alert('Restore Failed', msg);
      }
    })();
  };

  // ── Dynamic Styles ────────────────────────────────────
  const ds = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scrollContent: { paddingBottom: 100 },
    
    // Header
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.screenHorizontal,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
    },
    headerTitle: { ...typography.heading3, color: c.textPrimary },
    streakBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: tierStyle.bg,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: tierStyle.border,
    },
    streakBadgeText: { fontSize: 13, fontWeight: '700', color: tierStyle.glow },

    // Balance
    balanceContainer: {
      alignItems: 'center',
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.screenHorizontal,
    },
    balanceCoinIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: '#FFD700' + '20',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
      borderWidth: 2,
      borderColor: '#FFD700' + '40',
    },
    balanceAmount: {
      fontSize: 42,
      fontWeight: '900',
      color: c.textPrimary,
      letterSpacing: -1,
    },
    balanceLabel: {
      ...typography.body,
      color: c.textSecondary,
      marginTop: 4,
    },
    balanceTierBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: spacing.md,
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: tierStyle.bg,
      borderWidth: 1,
      borderColor: tierStyle.border,
    },
    balanceTierText: {
      fontSize: 13,
      fontWeight: '700',
      color: tierStyle.glow,
    },

    // Sections
    sectionPadding: { paddingHorizontal: spacing.screenHorizontal },
    sectionTitle: {
      ...typography.label,
      color: c.textMuted,
      marginBottom: spacing.md,
      marginTop: spacing.lg,
      letterSpacing: 1,
    },

    // Tier Card
    tierCard: {
      backgroundColor: c.surface,
      borderRadius: spacing.cardRadius,
      padding: spacing.lg,
      ...shadows.md,
      borderWidth: 1,
      borderColor: tierStyle.border,
    },
    tierHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    tierHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    tierName: {
      fontSize: 18,
      fontWeight: '800',
      color: tierStyle.glow,
    },
    tierDays: {
      ...typography.bodySmall,
      color: c.textSecondary,
    },
    tierProgressBg: {
      height: 8,
      backgroundColor: c.surfaceLight,
      borderRadius: 4,
      overflow: 'hidden',
      marginBottom: spacing.sm,
    },
    tierProgressFill: {
      height: '100%',
      borderRadius: 4,
    },
    tierProgressText: {
      ...typography.caption,
      color: c.textMuted,
    },
    tierEarnRate: {
      ...typography.bodySmall,
      color: c.textSecondary,
      marginTop: 6,
    },

    // Power-ups Card
    powerupCard: {
      backgroundColor: c.surface,
      borderRadius: spacing.cardRadius,
      padding: spacing.lg,
      ...shadows.md,
      borderWidth: 1,
      borderColor: c.border,
    },
    powerupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: spacing.sm,
    },
    powerupIconBg: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    powerupTitle: {
      ...typography.subtitle,
      color: c.textPrimary,
    },
    powerupDesc: {
      ...typography.bodySmall,
      color: c.textSecondary,
    },
    powerupFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    powerupStatus: {
      ...typography.bodySmall,
      color: c.textSecondary,
    },
    powerupButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: c.primary,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
    },
    powerupButtonDisabled: {
      backgroundColor: c.surfaceLight,
    },
    powerupButtonText: {
      fontSize: 14,
      fontWeight: '700',
      color: '#fff',
    },
    powerupButtonTextDisabled: {
      color: c.textMuted,
    },

    // IAP Cards
    iapRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    iapCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: spacing.cardRadius,
      padding: spacing.base,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: c.border,
      ...shadows.sm,
      position: 'relative',
    },
    iapCardHighlight: {
      borderColor: '#FF7A45',
      borderWidth: 2,
    },
    iapBadge: {
      position: 'absolute',
      top: -10,
      backgroundColor: '#FF7A45',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      zIndex: 1,
    },
    iapBadgeText: { color: '#FFF', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
    iapMegaBadge: {
      position: 'absolute',
      top: -10,
      backgroundColor: '#FF4757',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      zIndex: 1,
    },
    iapCoinImage: {
      width: 75,
      height: 75,
      resizeMode: 'contain',
      marginBottom: 8,
    },
    iapAmount: {
      fontSize: 26,
      fontWeight: '900',
      color: c.textPrimary,
    },
    iapLabel: {
      ...typography.caption,
      color: c.textMuted,
      marginBottom: 8,
    },
    iapPrice: {
      fontSize: 15,
      fontWeight: '700',
      color: c.primary,
    },
    iapPerCoin: {
      ...typography.caption,
      color: c.textMuted,
      marginTop: 2,
    },

    // How to Earn
    earnCard: {
      backgroundColor: c.surface,
      borderRadius: spacing.cardRadius,
      padding: spacing.lg,
      ...shadows.sm,
    },
    earnRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
    },
    earnRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    earnLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    earnEmoji: { fontSize: 18 },
    earnLabel: { ...typography.body, color: c.textPrimary, flex: 1 },
    earnAmount: {
      fontSize: 14,
      fontWeight: '700',
      color: '#FFD700',
    },

    // Premium Upsell
    premiumBanner: {
      borderRadius: spacing.cardRadius,
      padding: spacing.lg,
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: '#A98BFF' + '60',
      backgroundColor: '#A98BFF' + '10',
      marginTop: spacing.lg,
    },
    premiumTitle: {
      ...typography.subtitle,
      color: c.textPrimary,
      marginBottom: 4,
    },
    premiumDesc: {
      ...typography.bodySmall,
      color: c.textSecondary,
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    premiumButton: {
      backgroundColor: '#A98BFF',
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 14,
    },
    premiumButtonText: {
      color: '#fff',
      fontWeight: '700',
      fontSize: 15,
    },
  }), [c, tierStyle]);

  // ── Earn data ─────────────────────────────────────────
  const earnData = [
    { emoji: <Image source={require('../assets/ember.png')} style={{width: 20, height: 20, resizeMode: 'contain', transform: [{translateY: 3}]}} />, label: 'Daily streak (Ember)', amount: `+${tierInfo.dailyRate}/day` },
    { emoji: <Image source={require('../assets/bronze-medal.png')} style={{width: 20, height: 20, resizeMode: 'contain', transform: [{translateY: 3}]}} />, label: '7-day Bronze', amount: '+5' },
    { emoji: <Image source={require('../assets/silver-medal.png')} style={{width: 20, height: 20, resizeMode: 'contain', transform: [{translateY: 3}]}} />, label: '14-day Silver', amount: '+10' },
    { emoji: <Image source={require('../assets/gold-medal.png')} style={{width: 20, height: 20, resizeMode: 'contain', transform: [{translateY: 3}]}} />, label: '30-day Gold', amount: <>+25 + <Image source={require('../assets/streakfreeze.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} /></> },
    { emoji: <Image source={require('../assets/gemstone.png')} style={{width: 20, height: 20, resizeMode: 'contain', transform: [{translateY: 3}]}} />, label: '100-day Diamond', amount: <>+50 + <Image source={require('../assets/streakfreeze.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} />×2</> },
    { emoji: <Image source={require('../assets/crown.png')} style={{width: 20, height: 20, resizeMode: 'contain', transform: [{translateY: 3}]}} />, label: '365-day Legend', amount: <>+100 + <Image source={require('../assets/streakfreeze.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} />×2</> },
  ];

  const freezeMaxed = profile.streakFreezes >= 2;
  const canAffordFreeze = profile.nutriCoins >= 15;

  return (
    <SafeAreaView style={ds.container} edges={['top']}>
      {/* Header */}
      <View style={ds.header}>
        <TouchableOpacity onPress={() => safeGoBack(router, '/(tabs)')}>
          <Ionicons name="arrow-back" size={24} color={c.textPrimary} />
        </TouchableOpacity>
        <Text style={ds.headerTitle}>NutriCoin Shop</Text>
        <View style={ds.streakBadge}>
          <Image source={require('../assets/streak.png')} style={{width: 14, height: 14, resizeMode: 'contain'}} />
          <Text style={ds.streakBadgeText}>{streakDays}d</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={ds.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* ── Balance Header ── */}
        <View style={ds.balanceContainer}>
          <View style={ds.balanceCoinIcon}>
            <Image source={require('../assets/onecoin.png')} style={{width: 38, height: 38, resizeMode: 'contain'}} />
          </View>
          <Text style={ds.balanceAmount}>{profile.nutriCoins}</Text>
          <Text style={ds.balanceLabel}>NutriCoins</Text>
          <View style={ds.balanceTierBadge}>
            <Image source={tierInfo.icon} style={{width: 16, height: 16, resizeMode: 'contain'}} />
            <Text style={ds.balanceTierText}>{tierInfo.tier} Tier · +{tierInfo.dailyRate}/day</Text>
          </View>
          {revenueCatConfigured() ? (
            <TouchableOpacity onPress={handleRestorePurchases} style={{ marginTop: spacing.md }}>
              <Text style={{ ...typography.bodySmall, color: c.primary, fontWeight: '600' }}>
                Restore Purchases
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={ds.sectionPadding}>
          {/* ── Streak Tier Progress ── */}
          <Text style={ds.sectionTitle}>YOUR STREAK TIER</Text>
          <View style={ds.tierCard}>
            <View style={ds.tierHeader}>
              <View style={ds.tierHeaderLeft}>
                <Image source={tierInfo.icon} style={{width: 24, height: 24, resizeMode: 'contain'}} />
                <Text style={ds.tierName}>{tierInfo.tier}</Text>
              </View>
              <Text style={ds.tierDays}>Day {streakDays}</Text>
            </View>

            <View style={ds.tierProgressBg}>
              <View style={[ds.tierProgressFill, { width: `${tierInfo.progress * 100}%`, backgroundColor: tierStyle.glow }]} />
            </View>

            <Text style={ds.tierProgressText}>
              {tierInfo.daysToNext > 0
                ? `${tierInfo.nextTier} in ${tierInfo.daysToNext} days`
                : 'Max tier reached! 👑'}
            </Text>
            <Text style={ds.tierEarnRate}>
               Currently earning +{tierInfo.dailyRate} <Image source={require('../assets/onecoin.png')} style={{width: 14, height: 14, resizeMode: 'contain', transform: [{translateY: 2}]}} /> per day
            </Text>
          </View>

          {/* ── Power-Ups ── */}
          <Text style={ds.sectionTitle}>POWER-UPS</Text>
          <View style={ds.powerupCard}>
            <View style={ds.powerupHeader}>
              <View style={ds.powerupIconBg}>
                <Image source={require('../assets/streakfreeze.png')} style={{width: 40, height: 40, resizeMode: 'contain'}} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={ds.powerupTitle}>Streak Freeze</Text>
                <Text style={ds.powerupDesc}>Protects your streak if you miss a day</Text>
              </View>
            </View>

            <View style={ds.powerupFooter}>
              <Text style={ds.powerupStatus}>
                Equipped: {profile.streakFreezes}/2
              </Text>

              <TouchableOpacity
                style={[
                  ds.powerupButton,
                  (freezeMaxed || !canAffordFreeze) && ds.powerupButtonDisabled,
                ]}
                onPress={handleBuyFreeze}
                disabled={false} // Always tappable to show info
              >
                <Text style={[
                  ds.powerupButtonText,
                  (freezeMaxed || !canAffordFreeze) && ds.powerupButtonTextDisabled,
                ]}>
                  {freezeMaxed ? 'MAX' : <>BUY · 15 <Image source={require('../assets/onecoin.png')} style={{width: 14, height: 14, resizeMode: 'contain', transform: [{translateY: 2}]}} /></>}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Get More NutriCoins (IAP) ── */}
          <Text style={ds.sectionTitle}>GET MORE NUTRICOINS</Text>
          <View style={ds.iapRow}>
            {/* Starter Pack */}
            <TouchableOpacity style={ds.iapCard} onPress={() => handleBuyCoins(25, '$2.99')} disabled={buyingAmount !== null}>
              <Image source={require('../assets/smallcoins.png')} style={ds.iapCoinImage} />
              <Text style={ds.iapAmount}>25</Text>
              <Text style={ds.iapLabel}>NutriCoins</Text>
              <Text style={ds.iapPrice}>{buyingAmount === 25 ? 'Processing...' : '$2.99'}</Text>
            </TouchableOpacity>

            {/* Popular Pack */}
            <TouchableOpacity style={[ds.iapCard, ds.iapCardHighlight]} onPress={() => handleBuyCoins(65, '$7.99')} disabled={buyingAmount !== null}>
              <View style={ds.iapBadge}>
                <Text style={ds.iapBadgeText}>⭐ BEST VALUE</Text>
              </View>
              <Image source={require('../assets/mediumcoins.png')} style={ds.iapCoinImage} />
              <Text style={ds.iapAmount}>65</Text>
              <Text style={ds.iapLabel}>NutriCoins</Text>
              <Text style={ds.iapPrice}>{buyingAmount === 65 ? 'Processing...' : '$7.99'}</Text>
            </TouchableOpacity>

            {/* Mega Pack */}
            <TouchableOpacity style={ds.iapCard} onPress={() => handleBuyCoins(175, '$17.99')} disabled={buyingAmount !== null}>
              <View style={ds.iapMegaBadge}>
                <Text style={ds.iapBadgeText}><Image source={require('../assets/streak.png')} style={{width: 11, height: 11, resizeMode: 'contain'}} /> MEGA</Text>
              </View>
              <Image source={require('../assets/largecoins.png')} style={ds.iapCoinImage} />
              <Text style={ds.iapAmount}>175</Text>
              <Text style={ds.iapLabel}>NutriCoins</Text>
              <Text style={ds.iapPrice}>{buyingAmount === 175 ? 'Processing...' : '$17.99'}</Text>
            </TouchableOpacity>
          </View>

          {/* ── How to Earn ── */}
          <Text style={ds.sectionTitle}>HOW TO EARN</Text>
          <View style={ds.earnCard}>
            {earnData.map((item, i) => (
              <View
                key={i}
                style={[ds.earnRow, i < earnData.length - 1 && ds.earnRowBorder]}
              >
                <View style={ds.earnLeft}>
                  <Text style={ds.earnEmoji}>{item.emoji}</Text>
                  <Text style={ds.earnLabel}>{item.label}</Text>
                </View>
                <Text style={ds.earnAmount}>{item.amount}</Text>
              </View>
            ))}
          </View>

          {/* ── Premium Upsell (free users only) ── */}
          {!profile.isPremium && (
            <View style={ds.premiumBanner}>
              <Text style={{ fontSize: 28, marginBottom: 8 }}>💎</Text>
              <Text style={ds.premiumTitle}>Unlimited AI Scans</Text>
              <Text style={ds.premiumDesc}>
                Skip the coin cost per scan. Upgrade to Dietwise Premium and scan unlimited meals every day.
              </Text>
              <TouchableOpacity style={ds.premiumButton} onPress={() => router.push('/paywall')}>
                <Text style={ds.premiumButtonText}>Upgrade to Pro</Text>
              </TouchableOpacity>
            </View>
          )}
          
          <View style={{ height: 40 }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

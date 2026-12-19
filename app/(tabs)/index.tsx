import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Modal,
  Image,
} from 'react-native';
import { Text } from '../../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { spacing, brand, fonts, useTheme } from '../../src/theme';
import { useStore } from '../../src/store/useStore';
import CalorieHero from '../../src/components/home/CalorieHero';
import WaterCard from '../../src/components/home/WaterCard';
import FastingCard from '../../src/components/home/FastingCard';
import OfflineSyncNote from '../../src/components/home/OfflineSyncNote';
import { formatCalories } from '../../src/utils/calories';
import { getLocalToday } from '../../src/utils/date';
import { generateDailyInsights } from '../../src/services/ai';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function HomeScreen() {
  const [streakExpanded, setStreakExpanded] = useState(false);
  const [showCoinModal, setShowCoinModal] = useState(false);
  const { t } = useTranslation();
  const router = useRouter();
  const { colors: c } = useTheme();
  const profile = useStore((s) => s.profile);
  const todaysMeals = useStore((s) => s.todaysMeals);
  const streakDays = useStore((s) => s.streakDays);
  const milestoneAlert = useStore((s) => s.milestoneAlert);
  const clearMilestoneAlert = useStore((s) => s.clearMilestoneAlert);
  const dailyInsight = useStore((s) => s.dailyInsight);
  const setDailyInsight = useStore((s) => s.setDailyInsight);
  const dismissDailyInsight = useStore((s) => s.dismissDailyInsight);
  const totals = useStore.getState().getTodayTotals();
  const calorieGoal = profile.dailyCalorieGoal;

  const tierInfo = useStore.getState().getStreakTierInfo();

  // Generate daily insight for premium users once per day when they have meals
  useEffect(() => {
    if (!profile.isPremium) return;
    if (dailyInsight.date === getLocalToday() && dailyInsight.text) return;
    if (todaysMeals.length < 2) return;
    (async () => {
      try {
        const text = await generateDailyInsights(todaysMeals, true);
        if (text) setDailyInsight(text);
      } catch { /* silent */ }
    })();
  }, [todaysMeals.length, profile.isPremium]);

  const handleTokenPress = () => {
    setShowCoinModal(true);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };
  const past28Days = useMemo(() => {
    const days = [];
    const today = new Date();
    today.setHours(0,0,0,0);
    const dailySummaries = useStore.getState().dailySummaries;
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const summary = dailySummaries.find(s => s.date === dateStr);
      let tracked = !!summary && summary.totalCalories > 0;
      if (i === 0) tracked = totals.calories > 0;
      days.push({ id: i, label: d.getDate(), tracked, dateStr });
    }
    return days;
  }, [useStore.getState().dailySummaries, totals.calories]);

  const mealGroups = useMemo(() => [
    { type: 'breakfast', label: t('home.breakfast') },
    { type: 'lunch', label: t('home.lunch') },
    { type: 'dinner', label: t('home.dinner') },
    { type: 'snacks', label: t('home.snacks') },
  ], [t]);

  const ds = useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    scrollContent: {
      paddingHorizontal: spacing.screenHorizontal,
      paddingBottom: 110,
      paddingTop: spacing.md,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.base,
      gap: 12,
    },
    headerTextWrapper: {
      flex: 1,
      justifyContent: 'center',
    },
    headerGreeting: {
      fontSize: 14,
      color: c.textSecondary,
    },
    headerName: {
      fontFamily: fonts.display,
      fontSize: 26,
      color: c.textPrimary,
      letterSpacing: -0.5,
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    proBadge: {
      backgroundColor: brand.zest,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 999,
    },
    proBadgeText: {
      color: brand.forest,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      gap: 5,
    },
    pillText: {
      fontSize: 14,
      fontWeight: '800',
      color: brand.forest,
    },
    streakBanner: {
      backgroundColor: brand.tangerine,
      borderRadius: 28,
      padding: 20,
      marginBottom: spacing.xl,
    },
    streakBannerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    streakFlameBg: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: brand.oat,
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakBannerTitle: {
      fontFamily: fonts.display,
      fontSize: 22,
      color: brand.forest,
      letterSpacing: -0.3,
    },
    streakBannerSub: {
      fontSize: 13,
      fontWeight: '600',
      color: brand.forest,
      marginTop: 2,
    },
    streakWeekRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 18,
      paddingTop: 18,
      borderTopWidth: 1,
      borderTopColor: 'rgba(14,59,46,0.2)',
    },
    streakDayCol: {
      alignItems: 'center',
      gap: 8,
    },
    streakDayCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakDayText: { fontSize: 13, marginTop: 4 },
    streakExpandBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
    streakExpandText: { color: brand.forest, fontSize: 13, fontWeight: '700' },
    streakExpandedBody: { marginTop: 12, borderTopWidth: 1, borderColor: 'rgba(14,59,46,0.2)', paddingTop: 16 },
    roadmapContainer: { marginBottom: 20, backgroundColor: brand.oat, padding: 14, borderRadius: 16 },
    roadmapTitle: { fontSize: 14, fontWeight: '700', color: brand.forest, marginBottom: 6 },
    roadmapNodes: { flexDirection: 'row', alignItems: 'center' },
    roadmapText: { fontSize: 14, color: brand.forest, fontWeight: '700' },
    calendarTitle: { fontSize: 14, fontWeight: '700', color: brand.forest, marginBottom: 12 },
    calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
    calendarCell: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(14,59,46,0.12)', justifyContent: 'center', alignItems: 'center' },
    calendarCellActive: { backgroundColor: brand.forest },
    calendarDayText: { fontSize: 12, color: brand.forest },

    sectionHeader: {
      fontFamily: fonts.display,
      fontSize: 20,
      color: c.textPrimary,
      marginBottom: 12,
    },

    logMealBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: brand.zest,
      borderRadius: 999,
      height: 56,
      marginBottom: spacing.xl,
      gap: 8,
    },
    logMealBtnText: {
      color: brand.forest,
      fontSize: 16,
      fontWeight: '700',
    },

    targetsRow: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 12,
    },

    diaryGrid: {
      gap: 10,
    },
    diaryCard: {
      backgroundColor: c.surface,
      borderRadius: 22,
      paddingVertical: 14,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    diaryCardLeft: {
      flex: 1,
    },
    diaryTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: c.textPrimary,
      marginBottom: 2,
    },
    diaryCals: {
      fontSize: 13,
      color: c.textSecondary,
    },
    diaryAddBtn: {
      backgroundColor: c.textPrimary,
      paddingHorizontal: 14,
      height: 36,
      justifyContent: 'center',
      borderRadius: 999,
    },
    diaryAddBtnText: {
      color: c.background,
      fontSize: 13,
      fontWeight: '700',
    },

    // ── Coin Modal ──
    coinModalOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      padding: 24,
    },
    coinModalCard: {
      width: '100%' as any,
      maxWidth: 340,
      backgroundColor: c.surface,
      borderRadius: 28,
      padding: 28,
      alignItems: 'center' as const,

    },
    coinModalClose: {
      position: 'absolute' as const,
      top: 16,
      right: 16,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.surfaceLight,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    coinModalHero: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: brand.sun,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginBottom: 12,
    },
    coinModalBalance: {
      fontSize: 44,
      fontWeight: '900' as const,
      color: brand.forest,
      letterSpacing: -1,
    },
    coinModalBalanceLabel: {
      fontSize: 14,
      fontWeight: '600' as const,
      color: c.textSecondary,
      marginTop: -2,
    },
    coinModalProRow: {
      marginTop: 12,
    },
    coinModalProPill: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 6,
      backgroundColor: brand.zest,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
    },
    coinModalProText: {
      color: brand.forest,
      fontSize: 12,
      fontWeight: '700' as const,
    },
    coinModalDivider: {
      width: '100%' as any,
      height: 1,
      backgroundColor: c.border,
      marginVertical: 20,
    },
    coinModalSectionTitle: {
      fontSize: 13,
      fontWeight: '700' as const,
      color: c.textMuted,
      textTransform: 'uppercase' as const,
      letterSpacing: 0.8,
      alignSelf: 'flex-start' as const,
      marginBottom: 10,
    },
    coinModalEarnList: {
      width: '100%' as any,
      gap: 8,
      marginBottom: 18,
    },
    coinModalEarnRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      backgroundColor: c.surfaceLight,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    coinModalEarnIcon: {
      fontSize: 16,
      marginRight: 10,
    },
    coinModalEarnText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600' as const,
      color: c.textPrimary,
    },
    coinModalEarnAmount: {
      fontSize: 14,
      fontWeight: '800' as const,
      color: brand.leaf,
    },
    coinModalActions: {
      width: '100%' as any,
      gap: 10,
      marginTop: 4,
    },
    coinModalShopBtn: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 8,
      backgroundColor: brand.forest,
      paddingVertical: 15,
      borderRadius: 16,
    },
    coinModalShopBtnText: {
      color: brand.oat,
      fontSize: 15,
      fontWeight: '700' as const,
    },
    coinModalUpgradeBtn: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 6,
      backgroundColor: brand.zest,
      paddingVertical: 14,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: brand.zest,
    },
    coinModalUpgradeBtnText: {
      color: brand.forest,
      fontSize: 15,
      fontWeight: '700' as const,
    },
  }), [c]);

  return (
    <SafeAreaView style={ds.container} edges={['top']}>
      <ScrollView contentContainerStyle={ds.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Header: date, greeting, streak and coin pills */}
        <View style={ds.headerRow}>
          <TouchableOpacity style={ds.headerTextWrapper} onPress={() => router.push('/profile')} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Open profile">
            <Text style={ds.headerGreeting} numberOfLines={1}>
              {getGreeting()} · {new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
            </Text>
            <Text style={ds.headerName} numberOfLines={1}>
              {(profile.name || t('home.user')).split(' ')[0]}
            </Text>
          </TouchableOpacity>
          <View style={ds.headerRight}>
            {profile.isPremium && (
              <View style={ds.proBadge}>
                <Text style={ds.proBadgeText}>PRO</Text>
              </View>
            )}
            <View style={[ds.pill, { backgroundColor: brand.tangerine }]} accessibilityLabel={`${streakDays} day streak`}>
              <Ionicons name="flame" size={15} color={brand.forest} />
              <Text style={ds.pillText}>{streakDays}</Text>
            </View>
            <TouchableOpacity
              style={[ds.pill, { backgroundColor: brand.sun }]}
              onPress={handleTokenPress}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`${profile.nutriCoins} coins, open wallet`}
            >
              <Image source={require('../../assets/onecoin.png')} style={{width: 16, height: 16, resizeMode: 'contain'}} />
              <Text style={ds.pillText}>{profile.nutriCoins}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <OfflineSyncNote />
        <CalorieHero
          calories={totals.calories}
          goal={calorieGoal}
          protein={totals.protein}
          carbs={totals.carbs}
          fat={totals.fat}
          proteinGoal={profile.proteinGoal}
          carbsGoal={profile.carbsGoal}
          fatGoal={profile.fatGoal}
        />

        <View style={ds.targetsRow}>
          <WaterCard />
          <FastingCard />
        </View>

        <TouchableOpacity style={ds.logMealBtn} onPress={() => router.push('/(tabs)/scan')} activeOpacity={0.85} accessibilityRole="button">
          <Ionicons name="scan" size={20} color={brand.forest} />
          <Text style={ds.logMealBtnText}>Scan a meal</Text>
        </TouchableOpacity>

        <View style={ds.streakBanner}>
          <TouchableOpacity 
             style={[ds.streakBannerHeader, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]} 
             onPress={() => setStreakExpanded(!streakExpanded)}
             activeOpacity={0.7}
          >
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 14}}>
               <View style={ds.streakFlameBg}>
                 <Image source={require('../../assets/streak.png')} style={{width: 28, height: 28, resizeMode: 'contain'}} />
               </View>
               <View>
                  <Text style={ds.streakBannerTitle}>
                    {streakDays}-day streak
                  </Text>
                 <Text style={ds.streakBannerSub}>
                   {totals.calories > 0 ? <><Image source={tierInfo.icon} style={{width: 14, height: 14, resizeMode: 'contain', transform: [{translateY: 2}]}} /> {tierInfo.tier} Tier · +{tierInfo.dailyRate} <Image source={require('../../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} />/day</> : "Log a meal to keep it going!"}
                 </Text>
               </View>
            </View>
            <View style={ds.streakExpandBtn}>
               <Text style={ds.streakExpandText}>{streakExpanded ? "Less" : "View"}</Text>
               <Ionicons name={streakExpanded ? "chevron-up" : "chevron-down"} size={16} color={brand.forest} />
            </View>
          </TouchableOpacity>

          {/* Streak Freeze Status Row */}
          <View style={{
            flexDirection: 'row', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            marginTop: 14, 
            paddingTop: 14, 
            borderTopWidth: 1, 
            borderTopColor: 'rgba(14,59,46,0.2)',
          }}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
              <View>
                <Text style={{fontSize: 14, fontWeight: '700', color: brand.forest}}>Streak freezes</Text>
                <Text style={{fontSize: 12, color: brand.forest}}>Used automatically if you miss a day</Text>
              </View>
            </View>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
              {[0, 1].map((i) => (
                <View key={i} style={{
                  width: 32, height: 32, borderRadius: 10,
                  backgroundColor: i < profile.streakFreezes ? 'transparent' : 'rgba(14,59,46,0.12)',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  {i < profile.streakFreezes ? <Image source={require('../../assets/streakfreeze.png')} style={{width: 32, height: 32, resizeMode: 'contain'}} /> : <Text style={{fontSize: 16}}>·</Text>}
                </View>
              ))}
            </View>
          </View>

          {streakExpanded ? (
             <View style={ds.streakExpandedBody}>
                {/* Visual Roadmap to next milestone */}
                <View style={ds.roadmapContainer}>
                   <Text style={ds.roadmapTitle}>Journey to next Milestone</Text>
                   <View style={ds.roadmapNodes}>
                        <Text style={ds.roadmapText}>
                          {tierInfo.daysToNext > 0 ? (
                            <><Image source={tierInfo.icon} style={{width: 14, height: 14, resizeMode: 'contain', transform: [{translateY: 2}]}} /> {tierInfo.tier} → {tierInfo.nextTier} in {tierInfo.daysToNext} days!</>
                          ) : (
                            <><Image source={tierInfo.icon} style={{width: 14, height: 14, resizeMode: 'contain', transform: [{translateY: 2}]}} /> You've reached the highest tier! Legend status.</>
                          )}
                        </Text>
                   </View>
                </View>

                {/* 28 Day Calendar Grid */}
                <Text style={ds.calendarTitle}>Last 28 Days Tracking</Text>
                <View style={ds.calendarGrid}>
                  {past28Days.map((dsDay) => (
                    <View key={dsDay.id} style={[
                        ds.calendarCell, 
                        dsDay.tracked ? ds.calendarCellActive : {}
                    ]}>
                      {dsDay.tracked ? (
                        <Image source={require('../../assets/streak.png')} style={{width: 16, height: 16, resizeMode: 'contain'}} />
                      ) : (
                        <Text style={ds.calendarDayText}>{dsDay.label}</Text>
                      )}
                    </View>
                  ))}
                </View>
             </View>
          ) : (
            <View style={ds.streakWeekRow}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => {
               // 0=Mon, 6=Sun
               const currentDayIdx = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1; 
               const isToday = idx === currentDayIdx;
               const isPastAndTracked = idx < currentDayIdx && (currentDayIdx - idx) <= streakDays;
               const isTodayTracked = isToday && totals.calories > 0;
               const isActive = isPastAndTracked || isTodayTracked;
               
               return (
                 <View key={idx} style={ds.streakDayCol}>
                   <View style={[
                     ds.streakDayCircle, 
                     { 
                       backgroundColor: isActive ? brand.forest : 'rgba(14,59,46,0.12)',
                       borderWidth: isToday ? 2 : 0,
                       borderColor: brand.forest
                     }
                   ]}>
                     {isActive ? (
                       <Image source={require('../../assets/streak.png')} style={{width: 16, height: 16, resizeMode: 'contain'}} />
                     ) : (
                       <View style={{width: 8, height: 8, borderRadius: 4, backgroundColor: brand.forest, opacity: 0.4}} />
                     )}
                   </View>
                   <Text style={[
                     ds.streakDayText, 
                     { 
                       color: brand.forest, 
                       fontWeight: isToday ? '800' : '600' 
                     }
                   ]}>{day}</Text>
                  </View>
                );
             })}
            </View>
          )}
        </View>

        {/* Daily Insight (premium) */}
        {profile.isPremium && dailyInsight.text && !dailyInsight.dismissed && (
          <View style={{ backgroundColor: c.surface, borderRadius: 22, padding: 18, marginBottom: spacing.xl }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="sparkles" size={18} color={brand.leaf} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: c.textPrimary }}>Daily Insight</Text>
              </View>
              <TouchableOpacity onPress={dismissDailyInsight} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Ionicons name="close" size={18} color={c.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 14, color: c.textSecondary, lineHeight: 20 }}>{dailyInsight.text}</Text>
            <Text style={{ fontSize: 12, color: c.textMuted, marginTop: 8 }}>General guidance, not medical advice.</Text>
          </View>
        )}

        <Text style={ds.sectionHeader}>Today's meals</Text>
        <View style={ds.diaryGrid}>
          {mealGroups.map((group) => {
            const meals = todaysMeals.filter((m) => m.type === group.type);
            const groupCals = meals.reduce((sum, m) => sum + m.totalCalories, 0);
            return (
              <View key={group.type} style={ds.diaryCard}>
                <View style={ds.diaryCardLeft}>
                  <Text style={ds.diaryTitle}>{group.label}</Text>
                  <Text style={ds.diaryCals}>{groupCals > 0 ? formatCalories(groupCals) : '0'} calories</Text>
                </View>
                <TouchableOpacity 
                  style={ds.diaryAddBtn}
                  onPress={() => router.push('/(tabs)/scan')}
                >
                  <Text style={ds.diaryAddBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── NutriCoin Wallet Modal ── */}
      <Modal visible={showCoinModal} transparent animationType="fade">
        <TouchableOpacity 
          style={ds.coinModalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowCoinModal(false)}
        >
          <TouchableOpacity activeOpacity={1} style={ds.coinModalCard}>
            {/* Close button */}
            <TouchableOpacity 
              style={ds.coinModalClose} 
              onPress={() => setShowCoinModal(false)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="close" size={20} color={c.textMuted} />
            </TouchableOpacity>

            {/* Hero coin icon */}
            <View style={ds.coinModalHero}>
              <Image source={require('../../assets/onecoin.png')} style={{width: 48, height: 48, resizeMode: 'contain'}} />
            </View>

            {/* Balance */}
            <Text style={ds.coinModalBalance}>{profile.nutriCoins}</Text>
            <Text style={ds.coinModalBalanceLabel}>NutriCoins</Text>

            {/* PRO badge row */}
            {profile.isPremium && (
              <View style={ds.coinModalProRow}>
                <View style={ds.coinModalProPill}>
                  <Ionicons name="checkmark-circle" size={14} color="#FFF" />
                  <Text style={ds.coinModalProText}>PRO · Unlimited AI Scans</Text>
                </View>
              </View>
            )}

            {/* Earn info */}
            <View style={ds.coinModalDivider} />
            <Text style={ds.coinModalSectionTitle}>How to earn</Text>
            <View style={ds.coinModalEarnList}>
              <View style={ds.coinModalEarnRow}>
                <Text style={ds.coinModalEarnIcon}><Image source={require('../../assets/streak.png')} style={{width: 16, height: 16, resizeMode: 'contain'}} /></Text>
                <Text style={ds.coinModalEarnText}>Daily streak bonus</Text>
                <Text style={ds.coinModalEarnAmount}>+{tierInfo.dailyRate}/day</Text>
              </View>
              <View style={ds.coinModalEarnRow}>
                <Text style={ds.coinModalEarnIcon}>🏆</Text>
                <Text style={ds.coinModalEarnText}>Tier milestones</Text>
                <Text style={ds.coinModalEarnAmount}>+5 to +100</Text>
              </View>
            </View>

            {/* Spend info */}
            <Text style={ds.coinModalSectionTitle}>How to spend</Text>
            <View style={ds.coinModalEarnList}>
              <View style={ds.coinModalEarnRow}>
                <Image source={require('../../assets/streakfreeze.png')} style={{width: 16, height: 16, resizeMode: 'contain', marginRight: 10}} />
                <Text style={ds.coinModalEarnText}>Streak Freeze</Text>
                <Text style={[ds.coinModalEarnAmount, { color: brand.tangerine }]}>-15</Text>
              </View>
              {!profile.isPremium && (
                <View style={ds.coinModalEarnRow}>
                  <Text style={ds.coinModalEarnIcon}>✨</Text>
                  <Text style={ds.coinModalEarnText}>AI Scan</Text>
                  <Text style={[ds.coinModalEarnAmount, { color: brand.tangerine }]}>-3</Text>
                </View>
              )}
            </View>

            {/* Action buttons */}
            <View style={ds.coinModalActions}>
              <TouchableOpacity 
                style={ds.coinModalShopBtn} 
                onPress={() => { setShowCoinModal(false); router.push('/shop' as any); }}
                activeOpacity={0.8}
              >
                <Ionicons name="storefront" size={18} color="#FFF" />
                <Text style={ds.coinModalShopBtnText}>Go to Shop</Text>
              </TouchableOpacity>
              {!profile.isPremium && (
                <TouchableOpacity 
                  style={ds.coinModalUpgradeBtn} 
                  onPress={() => { setShowCoinModal(false); router.push('/paywall'); }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="diamond" size={16} color="#A98BFF" />
                  <Text style={ds.coinModalUpgradeBtnText}>Upgrade to PRO</Text>
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      {/* ── Milestone Celebration Modal ── */}
      <Modal visible={!!milestoneAlert} transparent animationType="fade">
        <TouchableOpacity
          style={ds.coinModalOverlay}
          activeOpacity={1}
          onPress={clearMilestoneAlert}
        >
          <TouchableOpacity activeOpacity={1} style={ds.coinModalCard}>
            <Text style={{ fontSize: 56, marginBottom: 8 }}>🎉</Text>
            <Text style={{ fontSize: 22, fontWeight: '800', color: c.textPrimary, textAlign: 'center' }}>
              {milestoneAlert?.tier} Milestone!
            </Text>
            <Text style={{ fontSize: 14, color: c.textSecondary, textAlign: 'center', marginTop: 6, lineHeight: 20 }}>
              You hit a {streakDays}-day streak!
            </Text>
            <View style={{ flexDirection: 'row', gap: 16, marginTop: 16, marginBottom: 8 }}>
              {(milestoneAlert?.coins ?? 0) > 0 && (
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: '#FFD700' }}>+{milestoneAlert?.coins}</Text>
                  <Text style={{ fontSize: 12, color: c.textMuted, fontWeight: '600' }}>NutriCoins</Text>
                </View>
              )}
              {(milestoneAlert?.freezes ?? 0) > 0 && (
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: '#00BCD4' }}>+{milestoneAlert?.freezes}</Text>
                  <Text style={{ fontSize: 12, color: c.textMuted, fontWeight: '600' }}>Freezes</Text>
                </View>
              )}
            </View>
            <TouchableOpacity
              style={[ds.coinModalShopBtn, { marginTop: 12 }]}
              onPress={clearMilestoneAlert}
            >
              <Text style={ds.coinModalShopBtnText}>Awesome!</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

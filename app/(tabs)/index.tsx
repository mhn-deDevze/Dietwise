import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Modal,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { typography, spacing, shadows, useTheme } from '../../src/theme';
import { useStore } from '../../src/store/useStore';
import { CalorieRing, WaterTracker, FastingTimer } from '../../src/components';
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
    if (hour < 12) return 'Good Morning,';
    if (hour < 18) return 'Good Afternoon,';
    return 'Good Evening,';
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
      marginBottom: spacing.xl,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    headerTextWrapper: {
      justifyContent: 'center',
    },
    headerGreeting: {
      fontSize: 14,
      color: c.textSecondary,
      fontWeight: '600',
    },
    headerName: {
      fontSize: 20,
      fontWeight: '800',
      color: c.textPrimary,
      letterSpacing: -0.5,
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    proBadge: {
      backgroundColor: '#A855F7',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    proBadgeText: {
      color: '#FFF',
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    tokenBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255,149,0,0.1)',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 16,
      gap: 4,
    },
    tokenText: {
      fontSize: 15,
      fontWeight: '800',
      color: '#FF9500',
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: c.surfaceLight,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: c.primary + '30',
      ...shadows.sm,
    },
    streakBanner: {
      backgroundColor: c.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: spacing.xl,
      ...shadows.md,
      borderWidth: 1,
      borderColor: tierInfo.color + '33',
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
      backgroundColor: 'rgba(255, 149, 0, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakBannerTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: c.textPrimary,
      letterSpacing: -0.3,
    },
    streakBannerSub: {
      fontSize: 13,
      color: c.textSecondary,
      marginTop: 2,
    },
    streakWeekRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 18,
      paddingTop: 18,
      borderTopWidth: 1,
      borderTopColor: 'rgba(0,0,0,0.05)',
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
    streakExpandText: { color: c.textSecondary, fontSize: 13, fontWeight: '600' },
    streakExpandedBody: { marginTop: 12, borderTopWidth: 1, borderColor: c.border, paddingTop: 16 },
    roadmapContainer: { marginBottom: 20, backgroundColor: 'rgba(255,149,0,0.05)', padding: 14, borderRadius: 12 },
    roadmapTitle: { fontSize: 14, fontWeight: '700', color: c.textPrimary, marginBottom: 6 },
    roadmapNodes: { flexDirection: 'row', alignItems: 'center' },
    roadmapText: { fontSize: 14, color: '#FF9500', fontWeight: 'bold' },
    calendarTitle: { fontSize: 14, fontWeight: '700', color: c.textPrimary, marginBottom: 12 },
    calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
    calendarCell: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.border, justifyContent: 'center', alignItems: 'center' },
    calendarCellActive: { backgroundColor: 'rgba(255, 149, 0, 0.15)', borderWidth: 1, borderColor: '#FF9500' },
    calendarDayText: { fontSize: 12, color: c.textMuted },

    sectionHeader: {
      fontSize: 18,
      fontWeight: '700',
      color: c.textPrimary,
      marginBottom: 12,
    },

    heroCard: {
      backgroundColor: c.surface,
      borderRadius: 24,
      padding: 24,
      marginBottom: 16,
      ...shadows.md,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(0,0,0,0.03)',
    },
    heroMacroRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      width: '100%',
      marginTop: 24,
    },
    heroMacroItem: {
      flex: 1,
      alignItems: 'flex-start',
      paddingHorizontal: 4,
    },
    heroMacroTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
    },
    heroMacroHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    heroMacroLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: c.textPrimary,
    },
    heroMacroValue: {
      fontSize: 11,
      color: c.textSecondary,
      fontWeight: '600',
    },
    heroMacroBarBg: {
      width: '100%',
      height: 4,
      backgroundColor: c.border,
      borderRadius: 2,
      marginTop: 6,
      overflow: 'hidden',
    },
    heroMacroBarFill: {
      height: '100%',
      borderRadius: 2,
    },

    logMealBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1C1C1E',
      borderRadius: 24,
      paddingVertical: 16,
      marginBottom: spacing.xl,
      gap: 8,
    },
    logMealBtnText: {
      color: '#fff',
      fontSize: 15,
      fontWeight: '700',
    },

    targetsRow: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: spacing.xl,
    },
    targetLinkCard: {
      flex: 1,
    },

    diaryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      justifyContent: 'space-between',
    },
    diaryCard: {
      width: (SCREEN_WIDTH - spacing.screenHorizontal * 2 - 12) / 2,
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      ...shadows.sm,
      borderWidth: 1,
      borderColor: 'rgba(0,0,0,0.03)',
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
      fontSize: 12,
      color: c.textSecondary,
    },
    diaryAddBtn: {
      backgroundColor: '#1C1C1E',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
    },
    diaryAddBtnText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '700',
    },

    // ── Coin Modal ──
    coinModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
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
      ...shadows.lg,
      borderWidth: 1,
      borderColor: 'rgba(255,149,0,0.12)',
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
      backgroundColor: 'rgba(255,149,0,0.1)',
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      marginBottom: 12,
    },
    coinModalBalance: {
      fontSize: 44,
      fontWeight: '900' as const,
      color: '#FF9500',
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
      backgroundColor: '#A855F7',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
    },
    coinModalProText: {
      color: '#FFF',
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
      color: '#00C853',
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
      backgroundColor: '#1C1C1E',
      paddingVertical: 15,
      borderRadius: 16,
    },
    coinModalShopBtnText: {
      color: '#FFF',
      fontSize: 15,
      fontWeight: '700' as const,
    },
    coinModalUpgradeBtn: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 6,
      backgroundColor: 'rgba(168,85,247,0.08)',
      paddingVertical: 14,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: 'rgba(168,85,247,0.25)',
    },
    coinModalUpgradeBtnText: {
      color: '#A855F7',
      fontSize: 15,
      fontWeight: '700' as const,
    },
  }), [c]);

  return (
    <SafeAreaView style={ds.container} edges={['top']}>
      <ScrollView contentContainerStyle={ds.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Top Profile Header */}
        <View style={ds.headerRow}>
          <View style={ds.headerLeft}>
            <TouchableOpacity style={ds.avatar} onPress={() => router.push('/profile')} activeOpacity={0.8}>
               <Ionicons name="person" size={20} color={c.primary} />
            </TouchableOpacity>
            <View style={ds.headerTextWrapper}>
              <Text style={ds.headerGreeting}>{getGreeting()}</Text>
              <Text style={ds.headerName}>{profile.name || t('home.user')}</Text>
            </View>
          </View>
          <View style={ds.headerRight}>
            {profile.isPremium && (
              <View style={ds.proBadge}>
                <Text style={ds.proBadgeText}>PRO</Text>
              </View>
            )}
            <TouchableOpacity 
              style={ds.tokenBadge} 
              onPress={handleTokenPress}
              activeOpacity={0.8}
            >
              <Image source={require('../../assets/onecoin.png')} style={{width: 18, height: 18, resizeMode: 'contain'}} />
              <Text style={ds.tokenText}>{profile.nutriCoins}</Text>
            </TouchableOpacity>
          </View>
        </View>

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
                    {streakDays} Day Streak!
                  </Text>
                 <Text style={ds.streakBannerSub}>
                   {totals.calories > 0 ? <><Image source={tierInfo.icon} style={{width: 14, height: 14, resizeMode: 'contain', transform: [{translateY: 2}]}} /> {tierInfo.tier} Tier · +{tierInfo.dailyRate} <Image source={require('../../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} />/day</> : "Log a meal to keep it going!"}
                 </Text>
               </View>
            </View>
            <View style={ds.streakExpandBtn}>
               <Text style={ds.streakExpandText}>{streakExpanded ? "Less" : "View"}</Text>
               <Ionicons name={streakExpanded ? "chevron-up" : "chevron-down"} size={16} color={c.textSecondary} />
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
            borderTopColor: c.border,
          }}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
              <View>
                <Text style={{fontSize: 14, fontWeight: '700', color: c.textPrimary}}>Streak Freezes</Text>
                <Text style={{fontSize: 11, color: c.textMuted}}>Auto-used if you miss a day</Text>
              </View>
            </View>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
              {[0, 1].map((i) => (
                <View key={i} style={{
                  width: 32, height: 32, borderRadius: 10,
                  backgroundColor: i < profile.streakFreezes ? 'transparent' : c.border + '60',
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
                       backgroundColor: isActive ? tierInfo.color + '25' : 'transparent',
                       borderWidth: isToday ? 2 : 0,
                       borderColor: tierInfo.color
                     }
                   ]}>
                     {isActive ? (
                       <Image source={require('../../assets/streak.png')} style={{width: 16, height: 16, resizeMode: 'contain'}} />
                     ) : (
                       <View style={{width: 8, height: 8, borderRadius: 4, backgroundColor: c.textMuted}} />
                     )}
                   </View>
                   <Text style={[
                     ds.streakDayText, 
                     { 
                       color: isToday ? c.textPrimary : c.textSecondary, 
                       fontWeight: isToday ? '800' : '600' 
                     }
                   ]}>{day}</Text>
                  </View>
                );
             })}
            </View>
          )}
        </View>

        <Text style={ds.sectionHeader}>Your Daily Balance</Text>
        
        <View style={ds.heroCard}>
          <CalorieRing
            consumed={totals.calories}
            goal={calorieGoal}
            size={SCREEN_WIDTH * 0.55}
          />

          <View style={ds.heroMacroRow}>
             <View style={ds.heroMacroItem}>
                <View style={ds.heroMacroTitleRow}>
                  <View style={ds.heroMacroHeaderRow}>
                    <Ionicons name="barbell" size={12} color={c.protein} />
                    <Text style={ds.heroMacroLabel}>Protein</Text>
                  </View>
                  <Text style={ds.heroMacroValue}>{Math.round(totals.protein)}/{profile.proteinGoal}g</Text>
                </View>
                <View style={ds.heroMacroBarBg}>
                  <View style={[ds.heroMacroBarFill, { width: `${Math.min(totals.protein / Math.max(profile.proteinGoal, 1), 1) * 100}%`, backgroundColor: c.protein }]} />
                </View>
             </View>
             <View style={ds.heroMacroItem}>
                <View style={ds.heroMacroTitleRow}>
                  <View style={ds.heroMacroHeaderRow}>
                    <Ionicons name="restaurant" size={12} color={c.carbs} />
                    <Text style={ds.heroMacroLabel}>Carbs</Text>
                  </View>
                  <Text style={ds.heroMacroValue}>{Math.round(totals.carbs)}/{profile.carbsGoal}g</Text>
                </View>
                <View style={ds.heroMacroBarBg}>
                  <View style={[ds.heroMacroBarFill, { width: `${Math.min(totals.carbs / Math.max(profile.carbsGoal, 1), 1) * 100}%`, backgroundColor: c.carbs }]} />
                </View>
             </View>
             <View style={ds.heroMacroItem}>
                <View style={ds.heroMacroTitleRow}>
                  <View style={ds.heroMacroHeaderRow}>
                    <Ionicons name="water" size={12} color={c.fat} />
                    <Text style={ds.heroMacroLabel}>Fat</Text>
                  </View>
                  <Text style={ds.heroMacroValue}>{Math.round(totals.fat)}/{profile.fatGoal}g</Text>
                </View>
                <View style={ds.heroMacroBarBg}>
                  <View style={[ds.heroMacroBarFill, { width: `${Math.min(totals.fat / Math.max(profile.fatGoal, 1), 1) * 100}%`, backgroundColor: c.fat }]} />
                </View>
             </View>
          </View>
        </View>

        <TouchableOpacity style={ds.logMealBtn} onPress={() => router.push('/(tabs)/scan')} activeOpacity={0.8}>
          <Ionicons name="camera" size={20} color="#FFF" />
          <Text style={ds.logMealBtnText}>Log Meal (AI Scanner)</Text>
        </TouchableOpacity>

        {/* Daily Insight (premium) */}
        {profile.isPremium && dailyInsight.text && !dailyInsight.dismissed && (
          <View style={{ backgroundColor: c.surface, borderRadius: 20, padding: 18, marginBottom: spacing.xl, borderWidth: 1, borderColor: c.primary + '25', ...shadows.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="sparkles" size={18} color={c.primary} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: c.textPrimary }}>Daily Insight</Text>
              </View>
              <TouchableOpacity onPress={dismissDailyInsight} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Ionicons name="close" size={18} color={c.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 14, color: c.textSecondary, lineHeight: 20 }}>{dailyInsight.text}</Text>
          </View>
        )}

        <Text style={ds.sectionHeader}>Daily Targets</Text>
        <View style={ds.targetsRow}>
          <TouchableOpacity 
            style={ds.targetLinkCard} 
            activeOpacity={0.8}
            onPress={() => router.push('/water' as any)}
            accessibilityRole="button"
            accessibilityLabel="Water tracker, open water log"
          >
            <WaterTracker />
          </TouchableOpacity>
          <TouchableOpacity 
            style={ds.targetLinkCard} 
            activeOpacity={0.8}
            onPress={() => {
              if (profile.isPremium) {
                router.push('/fasting' as any);
              } else {
                router.push('/paywall' as any);
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={profile.isPremium ? 'Fasting timer, open fasting' : 'Fasting, upgrade to unlock'}
          >
            <FastingTimer />
          </TouchableOpacity>
        </View>

        <Text style={ds.sectionHeader}>Diary</Text>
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
                <Text style={[ds.coinModalEarnAmount, { color: '#FF6B6B' }]}>-15</Text>
              </View>
              {!profile.isPremium && (
                <View style={ds.coinModalEarnRow}>
                  <Text style={ds.coinModalEarnIcon}>✨</Text>
                  <Text style={ds.coinModalEarnText}>AI Scan</Text>
                  <Text style={[ds.coinModalEarnAmount, { color: '#FF6B6B' }]}>-3</Text>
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
                  <Ionicons name="diamond" size={16} color="#A855F7" />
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
          <TouchableOpacity activeOpacity={1} style={[ds.coinModalCard, { borderColor: 'rgba(255,149,0,0.2)' }]}>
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

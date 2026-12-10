import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Text } from '../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeGoBack } from '../src/utils/navigation';
import Svg, { Circle } from 'react-native-svg';
import { useTheme, typography, spacing, shadows } from '../src/theme';
import { useStore } from '../src/store/useStore';
import { getLocalToday } from '../src/utils/date';
import { KetosisIcon, AutophagyIcon, GrowthHormoneIcon } from '../src/components/FastingIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const RING_SIZE = 240;
const STROKE_WIDTH = 16;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = RADIUS * 2 * Math.PI;

const stageData = [
  { title: 'Ketosis', desc: 'Body switches to fat-burning', icon: 'flame', startsAt: 12, endsAt: 16 },
  { title: 'Autophagy', desc: 'Cellular cleanup & repair', icon: 'sync-circle', startsAt: 16, endsAt: 20 },
  { title: 'Growth\u00A0Hormone', desc: 'Muscle preservation boost', icon: 'body', startsAt: 20, endsAt: 24 },
];

const FASTING_PLANS = [
  { hours: 12, label: '12:12', desc: 'Beginner' },
  { hours: 14, label: '14:10', desc: 'Easy' },
  { hours: 16, label: '16:8', desc: 'Popular' },
  { hours: 18, label: '18:6', desc: 'Advanced' },
  { hours: 20, label: '20:4', desc: 'Warrior' },
];

function hoursFromFastingPlan(plan: string | undefined): number {
  const map: Record<string, number> = {
    '12:12': 12,
    '14:10': 14,
    '16:8': 16,
    '18:6': 18,
    '20:4': 20,
  };
  if (plan && map[plan] != null) return map[plan];
  return 16;
}

export default function FastingScreen() {
  const router = useRouter();
  const { colors: c } = useTheme();
  const profile = useStore((s) => s.profile);
  const { isFasting, startTime, goalHours } = useStore((s) => s.fastingState);
  const startFast = useStore((s) => s.startFast);
  const endFast = useStore((s) => s.endFast);
  const fastingHistory = useStore((s) => s.fastingHistory) || [];

  const [elapsedMs, setElapsedMs] = useState(0);
  const [selectedPlanHours, setSelectedPlanHours] = useState(() =>
    hoursFromFastingPlan(profile.fastingPlan)
  );

  useEffect(() => {
    setSelectedPlanHours(hoursFromFastingPlan(profile.fastingPlan));
  }, [profile.fastingPlan]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isFasting && startTime) {
      const update = () => {
        setElapsedMs(Math.max(0, new Date().getTime() - new Date(startTime).getTime()));
      };
      update();
      interval = setInterval(update, 1000);
    } else {
      setElapsedMs(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isFasting, startTime]);

  if (!profile.isPremium) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: c.background }]}>
        <View style={s.nonPremiumWrap}>
          <Ionicons name="lock-closed" size={42} color={c.textSecondary} />
          <Text style={[s.nonPremiumTitle, { color: c.textPrimary }]}>Fasting is a Premium feature</Text>
          <Text style={[s.nonPremiumSub, { color: c.textSecondary }]}>
            Upgrade to unlock fasting plans, stages, and weekly consistency tracking.
          </Text>
          <TouchableOpacity
            style={s.mainActionBtn}
            onPress={() => router.replace('/paywall')}
            accessibilityRole="button"
            accessibilityLabel="Go premium to unlock fasting"
          >
            <Text style={s.mainActionBtnText}>Go Premium</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const totalGoalMs = goalHours * 60 * 60 * 1000;
  const progress = isFasting ? Math.min(elapsedMs / totalGoalMs, 1) : 0;
  const offset = CIRCUMFERENCE - progress * CIRCUMFERENCE;

  const remainingMs = Math.max(0, totalGoalMs - elapsedMs);
  const rHours = Math.floor(remainingMs / (1000 * 60 * 60));
  const rMinutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  const rSeconds = Math.floor((remainingMs % (1000 * 60)) / 1000);

  const remainingStr = isFasting 
    ? `${rHours}:${rMinutes.toString().padStart(2, '0')}:${rSeconds.toString().padStart(2, '0')}`
    : `${goalHours}:00:00`;

  const elapsedHours = elapsedMs / (1000 * 60 * 60); // fractional hours for stage calc

  // Build past 7 days from real fasting history
  const past7Days = React.useMemo(() => {
    const days: { label: string; val: number }[] = [];
    const today = new Date();
    today.setHours(0,0,0,0);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const entry = fastingHistory.find((e: any) => e.date === dateStr);
      days.push({
        label: d.toLocaleDateString('en-US', { weekday: 'short' }).charAt(0),
        val: entry ? entry.durationHours : 0,
      });
    }
    return days;
  }, [fastingHistory]);

  const ringColor = '#A98BFF'; // Deep purple per user request

  return (
    <SafeAreaView style={[s.container, { backgroundColor: c.background }]}>
      <View style={s.header}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => safeGoBack(router, '/(tabs)')}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={24} color={c.textPrimary} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: c.textPrimary }]}>Fasting Timer & Stages</Text>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        
        {/* Timer Hero Card */}
        <View style={s.timerContainer}>
           <View style={s.ringWrapper}>
             <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
               {/* Track */}
               <Circle
                 cx={RING_SIZE / 2}
                 cy={RING_SIZE / 2}
                 r={RADIUS}
                 stroke={c.border}
                 strokeWidth={STROKE_WIDTH}
                 fill="none"
               />
               {/* Progress */}
               <Circle
                 cx={RING_SIZE / 2}
                 cy={RING_SIZE / 2}
                 r={RADIUS}
                 stroke={ringColor}
                 strokeWidth={STROKE_WIDTH}
                 fill="none"
                 strokeDasharray={CIRCUMFERENCE}
                 strokeDashoffset={isFasting ? offset : CIRCUMFERENCE}
                 strokeLinecap="round"
                 transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
               />
             </Svg>
             
             <View style={s.ringInnerContent}>
               <Text style={[s.totalText, { color: c.textSecondary }]}>{goalHours}:00 Total</Text>
                 <Text style={[s.remainingValue, { color: ringColor }]}>{remainingStr}</Text>
               <Text style={[s.remainingText, { color: c.textSecondary }]}>Remaining</Text>
               
               <View style={s.breatheTag}>
                  <Ionicons name="radio-outline" size={14} color={c.textMuted} />
                  <Text style={[s.breatheText, { color: c.textMuted }]}>Breathe</Text>
                  <Ionicons name="radio-outline" size={14} color={c.textMuted} style={{ transform: [{ rotate: '180deg'}] }} />
               </View>
             </View>
           </View>
        </View>

        {/* Fasting Plan Selector — only show when not fasting */}
        {!isFasting && (
          <View style={s.planSection}>
            <Text style={[s.planLabel, { color: c.textSecondary }]}>Choose your fasting window</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.planRow}>
              {FASTING_PLANS.map((plan) => {
                const isSelected = selectedPlanHours === plan.hours;
                return (
                  <TouchableOpacity
                    key={plan.hours}
                    style={[
                      s.planChip,
                      { backgroundColor: isSelected ? ringColor : c.surface, borderColor: isSelected ? ringColor : c.border },
                    ]}
                    onPress={() => setSelectedPlanHours(plan.hours)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${plan.label} fasting plan, ${plan.desc}`}
                  >
                    <Text style={[s.planChipTitle, { color: isSelected ? '#FFF' : c.textPrimary }]}>{plan.label}</Text>
                    <Text style={[s.planChipSub, { color: isSelected ? 'rgba(255,255,255,0.7)' : c.textSecondary }]}>{plan.desc}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        <TouchableOpacity 
           style={[s.mainActionBtn, isFasting ? { backgroundColor: '#FF3B30' } : {}]} 
           onPress={() => isFasting ? endFast() : startFast(selectedPlanHours)}
           activeOpacity={0.8}
           accessibilityRole="button"
           accessibilityLabel={isFasting ? 'End fasting session' : `Start ${selectedPlanHours} hour fast`}
         >
           <Text style={s.mainActionBtnText}>{isFasting ? 'End Fast' : `Start ${selectedPlanHours}h Fast`}</Text>
         </TouchableOpacity>

        <Text style={[s.sectionHeader, { color: c.textPrimary }]}>Fasting Stages</Text>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.stagesScroll}>
           {stageData.map((stage, i) => {
             const stageProgress = isFasting 
               ? Math.min(Math.max((elapsedHours - stage.startsAt) / (stage.endsAt - stage.startsAt), 0), 1)
               : 0;
             const isReached = isFasting && elapsedHours >= stage.startsAt;
             return (
               <View key={i} style={[s.stageCard, { backgroundColor: c.surface }]}>
                  <View style={[s.iconBg, { backgroundColor: isReached ? ringColor + '20' : c.border + '40', borderWidth: 1, borderColor: isReached ? ringColor + '20' : c.border }]}>
                     {stage.icon === 'flame' && <KetosisIcon size={36} color={isReached ? ringColor : c.textSecondary} fillColor={isReached ? ringColor + '40' : c.border} />}
                     {stage.icon === 'sync-circle' && <AutophagyIcon size={36} color={isReached ? ringColor : c.textSecondary} fillColor={isReached ? ringColor + '40' : c.border} />}
                     {stage.icon === 'body' && <GrowthHormoneIcon size={36} color={isReached ? ringColor : c.textSecondary} fillColor={isReached ? ringColor + '40' : c.border} />}
                     {stage.icon !== 'flame' && stage.icon !== 'sync-circle' && stage.icon !== 'body' && (
                        <Ionicons name={stage.icon as any} size={28} color={isReached ? ringColor : c.textMuted} />
                     )}
                  </View>
                  <View style={s.stageTitleContainer}>
                    <Text style={[s.stageTitle, { color: isReached ? c.textPrimary : c.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit>{stage.title}</Text>
                  </View>
                  <Text style={[s.stageHours, { color: ringColor }]}>{stage.startsAt}h+</Text>
                  <Text style={s.stageDesc} numberOfLines={2}>{stage.desc}</Text>
                  <View style={s.stageBarBg}>
                    <View style={[s.stageBarFill, { backgroundColor: ringColor, width: `${stageProgress * 100}%` }]} />
                  </View>
               </View>
             );
           })}
        </ScrollView>

        <View style={[s.chartCard, { backgroundColor: c.surface }]}>
          <View style={s.chartHeader}>
            <View>
              <Text style={[s.chartTitle, { color: c.textPrimary }]}>Fasting Consistency</Text>
              <Text style={[s.chartSub, { color: c.textSecondary }]}>Last 7 Days</Text>
            </View>
            <View style={s.legendRow}>
              <View style={[s.legendDot, { backgroundColor: ringColor }]} />
              <Text style={[s.legendText, { color: c.textPrimary }]}>Hours Fasted</Text>
            </View>
          </View>

          <View style={s.chartBars}>
             {past7Days.map((d, i) => {
               const maxVal = Math.max(24, ...past7Days.map(x => x.val));
               const height = d.val > 0 ? Math.max((d.val / maxVal) * 100, 4) : 0;
               return (
                 <View key={i} style={s.barCol}>
                   <Text style={[s.barNum, { color: c.textSecondary }]}>{d.val > 0 ? `${d.val}h` : '-'}</Text>
                   <View style={[s.barFill, { height: `${height}%`, backgroundColor: d.val > 0 ? ringColor : c.border }]} />
                   <Text style={[s.barX, { color: c.textSecondary }]}>{d.label}</Text>
                 </View>
               );
             })}
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  nonPremiumWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  nonPremiumTitle: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  nonPremiumSub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
  },
  backBtn: {
    width: 40, height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  
  timerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginBottom: 20,
  },
  ringWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInnerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  remainingValue: {
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: -1,
  },
  remainingText: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: -4,
  },
  breatheTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 20,
    opacity: 0.6,
  },
  breatheText: {
    fontSize: 13,
  },

  mainActionBtn: {
    backgroundColor: '#0E3B2E',
    borderRadius: 999,
    paddingVertical: 18,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 24,
  },
  mainActionBtnText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },

  sectionHeader: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 16,
  },
  stagesScroll: {
    paddingBottom: 24,
    gap: 16,
  },
  stageCard: {
    width: 156,
    padding: 16,
    borderRadius: 20,
    alignItems: 'center',
    ...shadows.sm,
  },
  iconBg: {
    width: 56, height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stageTitleContainer: {
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    width: '100%',
  },
  stageTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  stageDesc: {
    fontSize: 11,
    color: 'gray',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 14,
    height: 30,
  },
  stageHours: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  stageBarBg: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  stageBarFill: {
    height: '100%',
    borderRadius: 3,
  },

  chartCard: {
    borderRadius: 24,
    padding: 20,
    ...shadows.sm,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  chartSub: {
    fontSize: 14,
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10, height: 10, borderRadius: 5,
  },
  legendText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chartBars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 180,
    paddingTop: 20,
  },
  barCol: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    width: 32,
  },
  barNum: {
    fontSize: 10,
    marginBottom: 4,
  },
  barFill: {
    width: '100%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  barX: {
    fontSize: 10,
    marginTop: 8,
  },
  planSection: {
    marginBottom: 16,
  },
  planLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  planRow: {
    gap: 10,
    paddingBottom: 4,
  },
  planChip: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    minWidth: 90,
  },
  planChipTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  planChipSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
});

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeGoBack } from '../src/utils/navigation';
import Svg, { Path, Circle } from 'react-native-svg';
import { useTheme, typography, spacing, shadows } from '../src/theme';
import { useStore } from '../src/store/useStore';
import WaterLimitModal from '../src/components/WaterLimitModal';
import BigBottleIcon from '../src/components/BigBottleIcon';
import { getLocalToday } from '../src/utils/date';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const QUICK_ADD = [
  { amount: 250, label: '250ml', image: require('../assets/250ml_cup.png') },
  { amount: 500, label: '500ml', image: require('../assets/500ml_bottle.png') },
  { amount: 750, label: '750ml', image: require('../assets/750ml_large_bottle.png') }
];

export default function WaterScreen() {
  const router = useRouter();
  const { colors: c } = useTheme();
  const waterIntake = useStore((s) => s.waterIntake);
  const waterGoal = useStore((s) => s.profile?.waterGoal) || 2500;
  const addWater = useStore((s) => s.addWater);
  const [showWarning, setShowWarning] = React.useState(false);

  const percentage = Math.min(Math.max((waterIntake / waterGoal) * 100, 0), 100);

  const waterHistory = useStore((s) => s.waterHistory);
  const past7Days = React.useMemo(() => {
    const days = [];
    const today = new Date();
    today.setHours(0,0,0,0);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const entry = waterHistory.find(e => e.date === dateStr);
      const val = entry ? entry.intake / 1000 : 0;
      days.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), val });
    }
    days[6].val = waterIntake / 1000;
    return days;
  }, [waterHistory, waterIntake]);
  const currentL = (waterIntake / 1000).toFixed(1);
  const goalL = (waterGoal / 1000).toFixed(1);

  const handleAdd = (ml: number) => {
    if (waterIntake + ml > 10000) {
      setShowWarning(true);
      return;
    }
    addWater(ml);
  };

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
        <Text style={[s.headerTitle, { color: c.textPrimary }]}>Hydration Tracker & Logger</Text>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        
        {/* Wave Hero Card */}
        <View style={[s.heroCard, { backgroundColor: c.surface }]}>
          <View style={StyleSheet.absoluteFill}>
            <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${percentage}%`, backgroundColor: '#1DA1F2' }}>
            <View style={{ position: 'absolute', top: -45, left: 0, right: 0, height: 45 }}>
                <Svg height="45" width="100%" viewBox="0 0 1440 120" preserveAspectRatio="none">
                  {/* Back Wave: Extreme high peak on left, deep valley on right, slight peek at far right edge */}
                  <Path fill="#8BD2F9" d="M 0,90 C 250,10 400,10 650,60 C 900,110 1050,110 1300,60 C 1350,50 1400,40 1440,40 L 1440,120 L 0,120 Z" />
                  {/* Front Wave: Deep valley on left, extreme high peak on right, dips back down on edge */}
                  <Path fill="#1DA1F2" d="M 0,40 C 250,110 450,110 700,60 C 950,10 1150,10 1440,70 L 1440,120 L 0,120 Z" />
                </Svg>
              </View>
            </View>
          </View>

          <View style={s.heroContent}>
            <Text style={[s.heroVal, { color: percentage > 40 ? '#FFF' : c.textPrimary }]}>{currentL}L / {goalL}L</Text>
            <Text style={[s.heroSub, { color: percentage > 40 ? 'rgba(255,255,255,0.8)' : c.textSecondary }]}>{Math.round(percentage)}% Hydrated</Text>
          </View>
        </View>


        <View style={s.quickGrid}>
          {QUICK_ADD.map((q, i) => {
            const size = (SCREEN_WIDTH - 48 - 24) / 3;
            // User wanted rings that are lime green (#B3E021) per the screenshot for these grid items?
            // Actually the prompt said "use vibrant green". Let's use #B3E021
            return (
              <View key={i} style={[s.quickCard, { backgroundColor: c.surface }]}>
                <View style={[s.iconBox, { borderColor: c.border, backgroundColor: '#FFF', overflow: 'hidden' }]}>
                  <Image source={q.image} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                </View>
                <Text style={[s.quickLabel, { color: c.textPrimary }]}>{q.label}</Text>
                <TouchableOpacity
                  style={s.quickAddBtn}
                  onPress={() => handleAdd(q.amount)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${q.label} of water`}
                >
                  <Text style={s.quickAddBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        <View style={[s.chartCard, { backgroundColor: c.surface }]}>
          <View style={s.chartHeader}>
            <View>
              <Text style={[s.chartTitle, { color: c.textPrimary }]}>Hydration History</Text>
              <Text style={[s.chartSub, { color: c.textSecondary }]}>Last 7 Days</Text>
            </View>
            <View style={s.legendRow}>
              <View style={[s.legendDot, { backgroundColor: '#3498DB' }]} />
              <Text style={[s.legendText, { color: c.textPrimary }]}>Daily Intake</Text>
            </View>
          </View>

          <View style={s.chartBars}>
             {past7Days.map((d, i) => {
               const maxVal = Math.max(3.0, ...past7Days.map(x => x.val));
               const height = (d.val / maxVal) * 100;
               return (
                 <View key={i} style={s.barCol}>
                   <Text style={[s.barNum, { color: c.textSecondary }]}>{d.val.toFixed(1)}L</Text>
                   <View style={[s.barFill, { height: `${height}%`, backgroundColor: '#3498DB' }]} />
                   <Text style={[s.barX, { color: c.textSecondary }]}>{d.label[0]}</Text>
                 </View>
               );
             })}
          </View>
        </View>

      </ScrollView>
      <WaterLimitModal visible={showWarning} onClose={() => setShowWarning(false)} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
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
  heroCard: {
    width: '100%',
    height: 180,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 20,
    ...shadows.md,
  },
  waveSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  heroContent: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroVal: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: -1,
  },
  heroSub: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    fontWeight: '500',
  },
  mainAddBtn: {
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 24,
  },
  mainAddBtnText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },
  quickGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  quickCard: {
    width: (SCREEN_WIDTH - 48 - 24) / 3,
    borderRadius: 20,
    padding: 12,
    alignItems: 'center',
    ...shadows.sm,
  },
  iconBox: {
    width: 60, height: 60,
    borderRadius: 30,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
  },
  quickAddBtn: {
    backgroundColor: '#1C1C1E',
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  quickAddBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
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
    fontSize: 9,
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
});

import React from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Alert,
  Image,
} from 'react-native';
import { Text } from '../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeGoBack } from '../src/utils/navigation';
import Svg, { Path, Circle } from 'react-native-svg';
import { useTheme, typography, spacing, shadows, brand, fonts } from '../src/theme';
import { Sage } from '../src/components/Sage';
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
    <SafeAreaView style={[s.container, { backgroundColor: brand.sky }]}>
      <View style={s.header}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => safeGoBack(router, '/(tabs)')}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={brand.oat} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: brand.forest }]}>Water</Text>
        <Text style={s.goalText}>Goal {goalL} L</Text>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        
        {/* Hero: amount, what is left, Sage and the bottle */}
        <View style={s.heroText}>
          <Text style={s.heroBig}>{currentL} L</Text>
          <Text style={s.heroLeft}>
            {waterIntake >= waterGoal
              ? 'Goal reached. Nicely done.'
              : `${((waterGoal - waterIntake) / 1000).toFixed(1)} L to go`}
          </Text>
        </View>
        <View style={s.heroStage}>
          <View style={s.bottle} accessibilityRole="image" accessibilityLabel={`Water bottle ${Math.round(percentage)} percent full`}>
            <View style={[s.bottleFill, { height: `${percentage}%` }]} />
            <Text style={[s.bottlePct, { color: percentage > 55 ? brand.zest : brand.forest }]}>{Math.round(percentage)}%</Text>
          </View>
          <Sage pose="sip" size={150} decorative />
        </View>

        <View style={s.quickGrid}>
          {QUICK_ADD.map((q, i) => {
            const size = (SCREEN_WIDTH - 48 - 24) / 3;
            // User wanted rings that are lime green (#B3E021) per the screenshot for these grid items?
            // Actually the prompt said "use vibrant green". Let's use #B3E021
            return (
              <View key={i} style={[s.quickCard, { backgroundColor: brand.oat }]}>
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

        <View style={[s.chartCard, { backgroundColor: brand.oat }]}>
          <View style={s.chartHeader}>
            <View>
              <Text style={[s.chartTitle, { color: c.textPrimary }]}>Hydration History</Text>
              <Text style={[s.chartSub, { color: c.textSecondary }]}>Last 7 Days</Text>
            </View>
            <View style={s.legendRow}>
              <View style={[s.legendDot, { backgroundColor: brand.forest }]} />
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
                   <View style={[s.barFill, { height: `${height}%`, backgroundColor: brand.forest }]} />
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
    width: 44, height: 44,
    borderRadius: 22,
    backgroundColor: brand.forest,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  headerTitle: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 22,
  },
  goalText: {
    fontSize: 15,
    fontWeight: '700',
    color: brand.forest,
  },
  heroText: { gap: 4, marginBottom: 8 },
  heroBig: { fontFamily: fonts.display, fontSize: 64, lineHeight: 68, letterSpacing: -2, color: brand.forest },
  heroLeft: { fontSize: 16, fontWeight: '600', color: brand.forest },
  heroStage: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, height: 250, marginBottom: 16 },
  bottle: {
    width: 120,
    height: 230,
    borderRadius: 36,
    backgroundColor: brand.oat,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottleFill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: brand.forest },
  bottlePct: { fontFamily: fonts.display, fontSize: 28, color: brand.zest },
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
    backgroundColor: '#0E3B2E',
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
    backgroundColor: brand.forest,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 999,
  },
  quickAddBtnText: {
    color: brand.zest,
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

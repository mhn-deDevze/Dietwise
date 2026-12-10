import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Alert,
} from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { useTheme, shadows } from '../theme';
import { useStore } from '../store/useStore';
import WaterLimitModal from './WaterLimitModal';

const QUICK_ADD_OPTIONS = [
  { amount: 150, label: '150ml', icon: 'cafe-outline' },
  { amount: 250, label: '250ml', icon: 'water-outline' },
  { amount: 500, label: '500ml', icon: 'pint-outline' }
];

const RING_SIZE = 110;
const STROKE_WIDTH = 10;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = RADIUS * 2 * Math.PI;

export default function WaterTracker() {
  const { colors: c } = useTheme();
  const waterIntake = useStore((s) => s.waterIntake);
  const waterGoal = useStore((s) => s.profile?.waterGoal) || 2500;
  const addWater = useStore((s) => s.addWater);

  const [undoStack, setUndoStack] = useState<number[]>([]);
  const [showWarning, setShowWarning] = useState(false);

  const handleAddWater = (ml: number) => {
    if (waterIntake + ml > 10000) {
      setShowWarning(true);
      return;
    }
    addWater(ml);
    setUndoStack((prev) => [...prev, ml]);
  };

  const currentWaterL = (waterIntake / 1000).toFixed(1);
  const goalWaterL = (waterGoal / 1000).toFixed(1);

  const percentage = Math.min(Math.max(waterIntake / Math.max(waterGoal, 1), 0), 1);
  const offset = CIRCUMFERENCE - percentage * CIRCUMFERENCE;
  
  // Static vibrant Bluish per user request
  const ringColor = '#3498DB'; 
  const ringColorAlpha20 = 'rgba(52, 152, 219, 0.15)';

  // Dynamic status based on intake
  const pct = Math.round(percentage * 100);
  const statusText = pct >= 100 ? '💧GOAL MET!  ' : pct >= 75 ? 'ALMOST THERE!' : pct >= 50 ? 'GOOD PROGRESS' : pct > 0 ? 'KEEP SIPPING' : 'START DRINKING';
  const statusDesc = pct >= 100 ? 'Amazing! You hit your daily target.' : pct >= 50 ? `${100 - pct}% left to reach your goal.` : 'Tap to log your water intake.';

  return (
    <View style={[s.card, { backgroundColor: c.surface }]}>
      <View style={s.header}>
        <Text style={[s.title, { color: c.textPrimary }]}>Water</Text>
        <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
      </View>

      <View style={s.contentRow}>
         <View style={s.ringWrapper}>
           <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
             <Circle
               cx={RING_SIZE / 2}
               cy={RING_SIZE / 2}
               r={RADIUS}
               stroke={c.border}
               strokeWidth={STROKE_WIDTH}
               fill="none"
             />
             <Circle
               cx={RING_SIZE / 2}
               cy={RING_SIZE / 2}
               r={RADIUS}
               stroke={ringColor}
               strokeWidth={STROKE_WIDTH}
               fill="none"
               strokeDasharray={CIRCUMFERENCE}
               strokeDashoffset={offset}
               strokeLinecap="round"
               transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
             />
           </Svg>
           <View style={s.ringInnerContent}>
             <Text style={[s.amountText, { color: c.textPrimary }]}>{currentWaterL}L</Text>
             <Text style={[s.targetText, { color: c.textMuted }]}>of {goalWaterL}L</Text>
           </View>
         </View>
         
         <View style={s.textWrapper}>
           <Text style={s.statusBannerText}>{statusText}</Text>
           <Text style={s.statusDesc}>{statusDesc}</Text>
         </View>
      </View>
      <WaterLimitModal visible={showWarning} onClose={() => setShowWarning(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 24,
    padding: 16,
    ...shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  contentRow: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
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
  amountText: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  targetText: {
    fontSize: 10,
    fontWeight: '500',
  },
  textWrapper: {
    alignItems: 'center',
  },
  statusBannerText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#3498DB',
    textAlign: 'center',
  },
  statusDesc: {
    fontSize: 11,
    color: 'gray',
    marginTop: 2,
    lineHeight: 14,
    textAlign: 'center',
  },
  quickActionBtn: {
    marginTop: 16,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
  },
  quickActionText: {
    fontWeight: '700',
    fontSize: 13,
    color: '#fff',
  },
});

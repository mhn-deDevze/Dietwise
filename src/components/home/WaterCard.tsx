import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '../AppText';
import { Sage } from '../Sage';
import { brand, fonts } from '../../theme';
import { useStore } from '../../store/useStore';

const QUICK_ADD_ML = 250;
const DAILY_SAFETY_CAP_ML = 10000;

export default function WaterCard() {
  const router = useRouter();
  const intake = useStore((s) => s.waterIntake);
  const goal = useStore((s) => s.profile?.waterGoal) || 2500;
  const addWater = useStore((s) => s.addWater);
  const canAdd = intake + QUICK_ADD_ML <= DAILY_SAFETY_CAP_ML;

  return (
    <View style={s.card}>
      {/* Whole-card tap opens the water log; the add button sits above it. */}
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={0.85}
        onPress={() => router.push('/water')}
        accessibilityRole="button"
        accessibilityLabel={`Water, ${(intake / 1000).toFixed(1)} of ${(goal / 1000).toFixed(1)} litres. Open water log`}
      />
      <Text style={s.title} pointerEvents="none">Water</Text>
      <View style={s.mascot} pointerEvents="none">
        <Sage pose="sip" size={96} decorative />
      </View>
      <View style={{ gap: 6 }} pointerEvents="box-none">
        <Text style={s.value} pointerEvents="none">
          {(intake / 1000).toFixed(1)}
          <Text style={s.unit}> / {(goal / 1000).toFixed(1)} L</Text>
        </Text>
        <TouchableOpacity
          style={[s.add, !canAdd && { opacity: 0.4 }]}
          disabled={!canAdd}
          onPress={() => addWater(QUICK_ADD_ML)}
          accessibilityRole="button"
          accessibilityLabel="Add 250 millilitres of water"
        >
          <Text style={s.addText}>+ 250 ml</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { flex: 1, height: 156, backgroundColor: brand.sky, borderRadius: 28, padding: 16, justifyContent: 'space-between', overflow: 'hidden' },
  title: { fontSize: 15, fontWeight: '700', color: brand.forest },
  mascot: { position: 'absolute', right: -14, bottom: -10 },
  value: { fontFamily: fonts.display, fontSize: 28, color: brand.forest },
  unit: { fontFamily: fonts.displayBold, fontSize: 16, color: brand.forest },
  add: { alignSelf: 'flex-start', height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: brand.forest, justifyContent: 'center' },
  addText: { color: brand.oat, fontWeight: '700', fontSize: 13 },
});

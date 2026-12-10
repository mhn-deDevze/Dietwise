import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { Text } from '../AppText';
import { brand, fonts } from '../../theme';
import { formatCalories } from '../../utils/calories';

interface Props {
  calories: number;
  goal: number;
  protein: number;
  carbs: number;
  fat: number;
  proteinGoal: number;
  carbsGoal: number;
  fatGoal: number;
}

const RING = 124;
const STROKE = 16;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

export default function CalorieHero(p: Props) {
  const goal = Math.max(p.goal, 1);
  const pct = Math.min(p.calories / goal, 1);
  const left = Math.round(goal - p.calories);
  const over = left < 0;

  const macros = [
    { label: 'Protein', value: p.protein, goal: p.proteinGoal, bg: brand.coral },
    { label: 'Carbs', value: p.carbs, goal: p.carbsGoal, bg: brand.sun },
    { label: 'Fat', value: p.fat, goal: p.fatGoal, bg: brand.blueberry },
  ];

  return (
    <View style={s.card}>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={s.label}>{over ? 'Over your goal by' : 'Calories left'}</Text>
          <Text style={[s.big, over && { color: brand.tangerine }]}>{formatCalories(Math.abs(left))}</Text>
          <Text style={s.label}>
            {formatCalories(Math.round(p.calories))} eaten of {formatCalories(goal)}
          </Text>
        </View>
        <View accessible accessibilityRole="image" accessibilityLabel={`${Math.round(pct * 100)} percent of daily calories eaten`}>
        <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
          <Circle cx={RING / 2} cy={RING / 2} r={R} fill="none" stroke={brand.forestSoft} strokeWidth={STROKE} />
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={R}
            fill="none"
            stroke={over ? brand.tangerine : brand.zest}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${CIRC * pct} ${CIRC}`}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
          <SvgText
            x={RING / 2}
            y={RING / 2 + 7}
            textAnchor="middle"
            fontFamily={fonts.display}
            fontSize={20}
            fill={brand.oat}
          >
            {`${Math.round(pct * 100)}%`}
          </SvgText>
        </Svg>
        </View>
      </View>
      <View style={s.macros}>
        {macros.map((m) => (
          <View key={m.label} style={[s.chip, { backgroundColor: m.bg }]}>
            <Text style={s.chipLabel}>{m.label}</Text>
            <Text style={s.chipValue}>{Math.round(m.value)}g</Text>
            <Text style={s.chipGoal}>of {m.goal}g</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: brand.forest, borderRadius: 28, padding: 20, gap: 16, marginBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { fontSize: 14, color: brand.mist },
  big: { fontFamily: fonts.display, fontSize: 54, lineHeight: 58, letterSpacing: -1.5, color: brand.zest },
  macros: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12 },
  chipLabel: { fontSize: 12, fontWeight: '600', color: brand.forest },
  chipValue: { fontSize: 18, fontWeight: '800', color: brand.forest },
  chipGoal: { fontSize: 12, color: brand.forest },
});

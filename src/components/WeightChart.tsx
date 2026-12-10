import React, { useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './AppText';
import Svg, { Path, Circle as SvgCircle, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, spacing, shadows } from '../theme';
import { useStore } from '../store/useStore';
import { formatWeight } from '../utils/units';
import TimeRangePills, { TimeRange, getDaysForRange } from './TimeRangePills';
import { filterByDays, smartAggregate } from '../utils/chartHelpers';

const CHART_WIDTH = 280;
const CHART_HEIGHT = 120;
const PADDING = { top: 10, bottom: 20, left: 8, right: 8 };

export default function WeightChart() {
  const { colors: c } = useTheme();
  const weightHistory = useStore((s) => s.weightHistory);
  const profile = useStore((s) => s.profile);
  const [range, setRange] = useState<TimeRange>('1M');

  const entries = useMemo(() => {
    const filtered = filterByDays(weightHistory, getDaysForRange(range));
    return smartAggregate(filtered, 'weight');
  }, [weightHistory, range]);

  if (weightHistory.length === 0) {
    return (
      <View style={[s.container, { backgroundColor: c.surface }]}>
        <View style={s.header}>
          <Text style={[s.title, { color: c.textPrimary }]}>⚖️ Weight</Text>
        </View>
        <TimeRangePills selected={range} onChange={setRange} />
        <View style={s.emptyState}>
          <Ionicons name="scale-outline" size={36} color={c.textMuted} />
          <Text style={[s.emptyText, { color: c.textMuted }]}>
            No weight logs yet. Log your first weight from your Profile!
          </Text>
        </View>
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <View style={[s.container, { backgroundColor: c.surface }]}>
        <View style={s.header}>
          <Text style={[s.title, { color: c.textPrimary }]}>⚖️ Weight</Text>
        </View>
        <TimeRangePills selected={range} onChange={setRange} />
        <Text style={[s.emptyText, { color: c.textMuted, paddingVertical: 20, textAlign: 'center' }]}>
          No data for this period
        </Text>
      </View>
    );
  }

  const values = entries.map((e) => e.value);
  const minW = Math.min(...values) - 1;
  const maxW = Math.max(...values) + 1;
  const rangeVal = maxW - minW || 1;

  const plotW = CHART_WIDTH - PADDING.left - PADDING.right;
  const plotH = CHART_HEIGHT - PADDING.top - PADDING.bottom;

  const points = entries.map((e, i) => ({
    x: PADDING.left + (i / Math.max(entries.length - 1, 1)) * plotW,
    y: PADDING.top + plotH - ((e.value - minW) / rangeVal) * plotH,
    weight: e.value,
    date: e.date,
  }));

  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x},${p.y}`)
    .join(' ');

  const latest = entries[entries.length - 1];
  const first = entries[0];
  const diff = latest.value - first.value;
  const diffStr = diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1);
  const diffColor = diff > 0 ? '#E8956D' : diff < 0 ? '#48BB78' : c.textMuted;

  const formatDate = (dateStr: string) =>
    new Date(dateStr + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <View style={[s.container, { backgroundColor: c.surface }]}>
      <View style={s.header}>
        <Text style={[s.title, { color: c.textPrimary }]}>⚖️ Weight</Text>
        <View style={s.headerRight}>
          <Text style={[s.currentWeight, { color: c.textPrimary }]}>
            {formatWeight(latest.value, profile.units)}
          </Text>
          <Text style={[s.diffBadge, { color: diffColor }]}>{diffStr} kg</Text>
        </View>
      </View>

      <TimeRangePills selected={range} onChange={setRange} />

      <View style={s.chartWrap}>
        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          <Line x1={PADDING.left} y1={PADDING.top} x2={PADDING.left} y2={PADDING.top + plotH} stroke={c.borderLight} strokeWidth={1} />
          <Line x1={PADDING.left} y1={PADDING.top + plotH} x2={PADDING.left + plotW} y2={PADDING.top + plotH} stroke={c.borderLight} strokeWidth={1} />
          <Path d={pathD} fill="none" stroke={c.primary} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          {points.map((p, i) => (
            <SvgCircle
              key={i}
              cx={p.x}
              cy={p.y}
              r={i === points.length - 1 ? 5 : 3}
              fill={i === points.length - 1 ? c.primary : c.primaryLight}
            />
          ))}
        </Svg>
      </View>

      <View style={s.dateRow}>
        <Text style={[s.dateLabel, { color: c.textMuted }]}>{formatDate(first.date)}</Text>
        <Text style={[s.dateLabel, { color: c.textMuted }]}>{formatDate(latest.date)}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    borderRadius: 20,
    padding: spacing.base,
    marginBottom: spacing.sectionGap,
    ...shadows.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: { fontSize: 16, fontWeight: '700' },
  headerRight: { alignItems: 'flex-end' },
  currentWeight: { fontSize: 18, fontWeight: '800' },
  diffBadge: { fontSize: 12, fontWeight: '600' },
  chartWrap: { alignItems: 'center', marginVertical: 4 },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  dateLabel: { fontSize: 10 },
  emptyState: { alignItems: 'center', padding: spacing.xl, gap: 8 },
  emptyText: { fontSize: 13, textAlign: 'center' },
});

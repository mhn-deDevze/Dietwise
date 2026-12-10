import React, { useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './AppText';
import Svg, { Rect, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, spacing, shadows } from '../theme';
import { useStore } from '../store/useStore';
import TimeRangePills, { TimeRange, getDaysForRange } from './TimeRangePills';
import { filterByDays } from '../utils/chartHelpers';

const CHART_WIDTH = 280;
const CHART_HEIGHT = 120;
const PADDING = { top: 10, bottom: 20, left: 8, right: 8 };
const BAR_COLOR = '#3498DB';
const BAR_COLOR_LIGHT = 'rgba(52, 152, 219, 0.35)';

/** Group entries by week, returning average intake & goal per week */
function groupWaterByWeek(entries: { date: string; intake: number; goal: number }[]) {
  const weeks: Record<string, { intake: number; goal: number; count: number; lastDate: string }> = {};
  entries.forEach((e) => {
    const d = new Date(e.date + 'T12:00:00');
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const ws = new Date(d); ws.setDate(diff);
    const key = ws.toISOString().split('T')[0];
    if (!weeks[key]) weeks[key] = { intake: 0, goal: 0, count: 0, lastDate: e.date };
    weeks[key].intake += e.intake;
    weeks[key].goal += e.goal;
    weeks[key].count += 1;
    weeks[key].lastDate = e.date;
  });
  return Object.entries(weeks)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, w]) => ({
      date: w.lastDate,
      intake: Math.round(w.intake / w.count),
      goal: Math.round(w.goal / w.count),
    }));
}

/** Group entries by month */
function groupWaterByMonth(entries: { date: string; intake: number; goal: number }[]) {
  const months: Record<string, { intake: number; goal: number; count: number; lastDate: string }> = {};
  entries.forEach((e) => {
    const key = e.date.substring(0, 7);
    if (!months[key]) months[key] = { intake: 0, goal: 0, count: 0, lastDate: e.date };
    months[key].intake += e.intake;
    months[key].goal += e.goal;
    months[key].count += 1;
    months[key].lastDate = e.date;
  });
  return Object.entries(months)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, m]) => ({
      date: m.lastDate,
      intake: Math.round(m.intake / m.count),
      goal: Math.round(m.goal / m.count),
    }));
}

export default function WaterChart() {
  const { colors: c } = useTheme();
  const waterHistory = useStore((s) => s.waterHistory);
  const [range, setRange] = useState<TimeRange>('1W');

  const entries = useMemo(() => {
    const filtered = filterByDays(waterHistory, getDaysForRange(range));
    if (filtered.length <= 14) return filtered;
    if (filtered.length <= 90) return groupWaterByWeek(filtered);
    return groupWaterByMonth(filtered);
  }, [waterHistory, range]);

  if (waterHistory.length === 0) {
    return (
      <View style={[s.container, { backgroundColor: c.surface }]}>
        <View style={s.header}>
          <Text style={[s.title, { color: c.textPrimary }]}>💧 Hydration</Text>
        </View>
        <TimeRangePills selected={range} onChange={setRange} />
        <View style={s.emptyState}>
          <Ionicons name="water-outline" size={36} color={c.textMuted} />
          <Text style={[s.emptyText, { color: c.textMuted }]}>
            No hydration history yet. Your daily water intake will appear here tomorrow!
          </Text>
        </View>
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <View style={[s.container, { backgroundColor: c.surface }]}>
        <View style={s.header}>
          <Text style={[s.title, { color: c.textPrimary }]}>💧 Hydration</Text>
        </View>
        <TimeRangePills selected={range} onChange={setRange} />
        <Text style={[s.emptyText, { color: c.textMuted, paddingVertical: 20, textAlign: 'center' }]}>
          No data for this period
        </Text>
      </View>
    );
  }

  const intakes = entries.map((e) => e.intake);
  const goals = entries.map((e) => e.goal);
  const maxVal = Math.max(...intakes, ...goals, 1);

  const plotW = CHART_WIDTH - PADDING.left - PADDING.right;
  const plotH = CHART_HEIGHT - PADDING.top - PADDING.bottom;
  const gap = plotW / entries.length;
  const barW = Math.min(24, gap * 0.6);

  const avgIntake = Math.round(intakes.reduce((a, b) => a + b, 0) / intakes.length);
  const daysHitGoal = entries.filter((e) => e.intake >= e.goal).length;

  const formatDate = (dateStr: string) =>
    new Date(dateStr + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  // Day / week / month labels based on range
  const getLabel = (dateStr: string) => {
    if (range === '1W' || range === '1M') {
      return new Date(dateStr + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3);
    }
    if (range === '3M') {
      const d = new Date(dateStr + 'T12:00:00');
      return `${d.toLocaleDateString(undefined, { month: 'short' }).slice(0, 3)} ${d.getDate()}`;
    }
    return new Date(dateStr + 'T12:00:00').toLocaleDateString(undefined, { month: 'short' }).slice(0, 3);
  };

  return (
    <View style={[s.container, { backgroundColor: c.surface }]}>
      <View style={s.header}>
        <Text style={[s.title, { color: c.textPrimary }]}>💧 Hydration</Text>
        <View style={s.headerRight}>
          <Text style={[s.statValue, { color: c.textPrimary }]}>
            {(avgIntake / 1000).toFixed(1)}L avg
          </Text>
          <Text style={[s.statSub, { color: daysHitGoal >= entries.length / 2 ? '#48BB78' : '#E8956D' }]}>
            {daysHitGoal}/{entries.length} days met
          </Text>
        </View>
      </View>

      <TimeRangePills selected={range} onChange={setRange} />

      <View style={s.chartWrap}>
        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          <Line
            x1={PADDING.left} y1={PADDING.top + plotH}
            x2={PADDING.left + plotW} y2={PADDING.top + plotH}
            stroke={c.borderLight} strokeWidth={1}
          />

          {/* Goal line from first entry */}
          {(() => {
            const goalY = PADDING.top + plotH - (entries[0].goal / maxVal) * plotH;
            return (
              <Line
                x1={PADDING.left} y1={goalY}
                x2={PADDING.left + plotW} y2={goalY}
                stroke={BAR_COLOR} strokeWidth={1} strokeDasharray="4,3" opacity={0.4}
              />
            );
          })()}

          {entries.map((e, i) => {
            const barH = (e.intake / maxVal) * plotH;
            const x = PADDING.left + i * gap + (gap - barW) / 2;
            const y = PADDING.top + plotH - barH;
            const metGoal = e.intake >= e.goal;
            return (
              <Rect
                key={i}
                x={x} y={y}
                width={barW}
                height={Math.max(barH, 2)}
                rx={barW / 2} ry={barW / 2}
                fill={metGoal ? BAR_COLOR : BAR_COLOR_LIGHT}
              />
            );
          })}
        </Svg>
      </View>

      {/* Date labels — show first and last only to avoid crowding */}
      <View style={s.dateRow}>
        <Text style={[s.dateLabel, { color: c.textMuted }]}>{formatDate(entries[0].date)}</Text>
        <Text style={[s.dateLabel, { color: c.textMuted }]}>{formatDate(entries[entries.length - 1].date)}</Text>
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
  statValue: { fontSize: 18, fontWeight: '800' },
  statSub: { fontSize: 12, fontWeight: '600' },
  chartWrap: { alignItems: 'center', marginVertical: 4 },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  dateLabel: { fontSize: 10 },
  emptyState: { alignItems: 'center', padding: spacing.xl, gap: 8 },
  emptyText: { fontSize: 13, textAlign: 'center' },
});

import React, { useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './AppText';
import Svg, { Rect, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, spacing, shadows } from '../theme';
import { useStore, FastingLogEntry } from '../store/useStore';
import TimeRangePills, { TimeRange, getDaysForRange } from './TimeRangePills';
import { filterByDays } from '../utils/chartHelpers';

const CHART_WIDTH = 280;
const CHART_HEIGHT = 120;
const PADDING = { top: 10, bottom: 20, left: 8, right: 8 };
const BAR_COLOR = '#A98BFF';          // Deep purple matching the fasting UI
const BAR_COLOR_LIGHT = 'rgba(168, 85, 247, 0.35)';

/** Group entries by week, returning average duration & goal per week */
function groupFastingByWeek(entries: FastingLogEntry[]) {
  const weeks: Record<string, { duration: number; goal: number; count: number; lastDate: string }> = {};
  entries.forEach((e) => {
    const d = new Date(e.date + 'T12:00:00');
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const ws = new Date(d); ws.setDate(diff);
    const key = ws.toISOString().split('T')[0];
    if (!weeks[key]) weeks[key] = { duration: 0, goal: 0, count: 0, lastDate: e.date };
    weeks[key].duration += e.durationHours;
    weeks[key].goal += e.goalHours;
    weeks[key].count += 1;
    weeks[key].lastDate = e.date;
  });
  return Object.entries(weeks)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, w]) => ({
      date: w.lastDate,
      durationHours: Math.round((w.duration / w.count) * 10) / 10,
      goalHours: Math.round((w.goal / w.count) * 10) / 10,
    }));
}

/** Group entries by month */
function groupFastingByMonth(entries: FastingLogEntry[]) {
  const months: Record<string, { duration: number; goal: number; count: number; lastDate: string }> = {};
  entries.forEach((e) => {
    const key = e.date.substring(0, 7);
    if (!months[key]) months[key] = { duration: 0, goal: 0, count: 0, lastDate: e.date };
    months[key].duration += e.durationHours;
    months[key].goal += e.goalHours;
    months[key].count += 1;
    months[key].lastDate = e.date;
  });
  return Object.entries(months)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, m]) => ({
      date: m.lastDate,
      durationHours: Math.round((m.duration / m.count) * 10) / 10,
      goalHours: Math.round((m.goal / m.count) * 10) / 10,
    }));
}

export default function FastingChart() {
  const { colors: c } = useTheme();
  const fastingHistory = useStore((s) => s.fastingHistory) || [];
  const profile = useStore((s) => s.profile);
  const [range, setRange] = useState<TimeRange>('1M');

  const entries = useMemo(() => {
    const filtered = filterByDays(fastingHistory, getDaysForRange(range));
    if (filtered.length <= 14) return filtered.map((e) => ({ date: e.date, durationHours: e.durationHours, goalHours: e.goalHours }));
    if (filtered.length <= 90) return groupFastingByWeek(filtered);
    return groupFastingByMonth(filtered);
  }, [fastingHistory, range]);

  // Non-premium users don't have fasting — hide the chart entirely
  if (!profile.isPremium) return null;

  if (fastingHistory.length === 0) {
    return (
      <View style={[s.container, { backgroundColor: c.surface }]}>
        <View style={s.header}>
          <Text style={[s.title, { color: c.textPrimary }]}>🕐 Fasting</Text>
        </View>
        <TimeRangePills selected={range} onChange={setRange} />
        <View style={s.emptyState}>
          <Ionicons name="timer-outline" size={36} color={c.textMuted} />
          <Text style={[s.emptyText, { color: c.textMuted }]}>
            No fasting history yet. Complete your first fast to see trends here!
          </Text>
        </View>
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <View style={[s.container, { backgroundColor: c.surface }]}>
        <View style={s.header}>
          <Text style={[s.title, { color: c.textPrimary }]}>🕐 Fasting</Text>
        </View>
        <TimeRangePills selected={range} onChange={setRange} />
        <Text style={[s.emptyText, { color: c.textMuted, paddingVertical: 20, textAlign: 'center' }]}>
          No data for this period
        </Text>
      </View>
    );
  }

  const durations = entries.map((e) => e.durationHours);
  const goals = entries.map((e) => e.goalHours);
  const maxVal = Math.max(...durations, ...goals, 1);

  const plotW = CHART_WIDTH - PADDING.left - PADDING.right;
  const plotH = CHART_HEIGHT - PADDING.top - PADDING.bottom;
  const gap = plotW / entries.length;
  const barW = Math.min(24, gap * 0.6);

  const avgDuration = Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10;
  const daysHitGoal = entries.filter((e) => e.durationHours >= e.goalHours).length;

  const formatDate = (dateStr: string) =>
    new Date(dateStr + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <View style={[s.container, { backgroundColor: c.surface }]}>
      <View style={s.header}>
        <Text style={[s.title, { color: c.textPrimary }]}>🕐 Fasting</Text>
        <View style={s.headerRight}>
          <Text style={[s.statValue, { color: c.textPrimary }]}>
            {avgDuration}h avg
          </Text>
          <Text style={[s.statSub, { color: daysHitGoal >= entries.length / 2 ? '#48BB78' : '#E8956D' }]}>
            {daysHitGoal}/{entries.length} goals met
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
            const goalY = PADDING.top + plotH - (entries[0].goalHours / maxVal) * plotH;
            return (
              <Line
                x1={PADDING.left} y1={goalY}
                x2={PADDING.left + plotW} y2={goalY}
                stroke={BAR_COLOR} strokeWidth={1} strokeDasharray="4,3" opacity={0.4}
              />
            );
          })()}

          {entries.map((e, i) => {
            const barH = (e.durationHours / maxVal) * plotH;
            const x = PADDING.left + i * gap + (gap - barW) / 2;
            const y = PADDING.top + plotH - barH;
            const metGoal = e.durationHours >= e.goalHours;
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

      {/* Date labels */}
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

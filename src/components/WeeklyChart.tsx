import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './AppText';
import { useTheme, spacing, shadows } from '../theme';
import { useStore } from '../store/useStore';
import { formatCalories } from '../utils/calories';
import { getLocalToday } from '../utils/date';
import TimeRangePills, { TimeRange, getDaysForRange } from './TimeRangePills';

export default function WeeklyChart() {
  const { colors: c } = useTheme();
  const dailySummaries = useStore((s) => s.dailySummaries);
  const todayTotals = useStore.getState().getTodayTotals();
  const calorieGoal = useStore((s) => s.profile.dailyCalorieGoal);
  const [range, setRange] = useState<TimeRange>('1W');

  const days = useMemo(() => {
    const numDays = getDaysForRange(range);
    const today = new Date();
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const raw: { label: string; cals: number; date: string }[] = [];

    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      const isToday = i === 0;
      const summary = dailySummaries.find((s) => s.date === dateStr);
      const cals = isToday ? todayTotals.calories : (summary?.totalCalories || 0);
      raw.push({
        label: dayLabels[d.getDay()],
        cals,
        date: dateStr,
      });
    }

    // For longer ranges, aggregate to avoid rendering 365 tiny bars
    if (numDays <= 7) return raw;

    if (numDays <= 30) {
      // Group by week (show ~4 bars)
      return aggregateByWeek(raw, dayLabels);
    }

    if (numDays <= 90) {
      // Group by week (show ~13 bars)
      return aggregateByWeek(raw, dayLabels);
    }

    // 1Y: Group by month (show ~12 bars)
    return aggregateByMonth(raw, monthLabels);
  }, [dailySummaries, todayTotals.calories, calorieGoal, range]);

  const maxCals = Math.max(calorieGoal, ...days.map((d) => d.cals), 1);
  const BAR_MAX_HEIGHT = 100;

  // Title label
  const titleLabel = range === '1W' ? '📊 This Week'
    : range === '1M' ? '📊 This Month'
    : range === '3M' ? '📊 Last 3 Months'
    : '📊 This Year';

  return (
    <View style={[s.container, { backgroundColor: c.surface }]}>
      <View style={s.header}>
        <Text style={[s.title, { color: c.textPrimary }]}>{titleLabel}</Text>
        <Text style={[s.goalLine, { color: c.textMuted }]}>
          Goal: {formatCalories(calorieGoal)} kcal
        </Text>
      </View>

      <TimeRangePills selected={range} onChange={setRange} />

      <View style={s.chartArea}>
        {/* Goal line */}
        <View style={[s.goalDash, {
          bottom: (calorieGoal / maxCals) * BAR_MAX_HEIGHT,
          borderColor: c.primary + '50',
        }]} />

        {/* Bars */}
        <View style={s.barsRow}>
          {days.map((day, i) => {
            const height = Math.max((day.cals / maxCals) * BAR_MAX_HEIGHT, 4);
            const isLast = i === days.length - 1;
            const overGoal = day.cals > calorieGoal;
            const barColor = day.cals === 0
              ? c.surfaceElevated
              : overGoal
                ? '#F28B82'
                : isLast
                  ? c.primary
                  : c.secondary;

            return (
              <View key={day.date + i} style={s.barCol}>
                <Text style={[s.barValue, { color: c.textMuted }]}>
                  {day.cals > 0 ? formatCalories(day.cals) : ''}
                </Text>
                <View style={[s.bar, { height, backgroundColor: barColor, borderRadius: 6 }]} />
                <Text style={[s.barLabel, {
                  color: isLast ? c.textPrimary : c.textMuted,
                  fontWeight: isLast ? '700' : '500',
                }]}>
                  {day.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function aggregateByWeek(
  raw: { label: string; cals: number; date: string }[],
  dayLabels: string[]
): { label: string; cals: number; date: string }[] {
  const weeks: Record<string, { total: number; count: number; lastDate: string }> = {};
  raw.forEach((d) => {
    const dt = new Date(d.date + 'T12:00:00');
    const day = dt.getDay();
    const diff = dt.getDate() - day + (day === 0 ? -6 : 1);
    const ws = new Date(dt); ws.setDate(diff);
    const key = ws.toISOString().split('T')[0];
    if (!weeks[key]) weeks[key] = { total: 0, count: 0, lastDate: d.date };
    weeks[key].total += d.cals;
    weeks[key].count += 1;
    weeks[key].lastDate = d.date;
  });
  return Object.entries(weeks)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, w]) => {
      const d = new Date(w.lastDate + 'T12:00:00');
      return {
        label: `${d.toLocaleDateString(undefined, { month: 'short' }).slice(0, 3)} ${d.getDate()}`,
        cals: Math.round(w.total / w.count),
        date: w.lastDate,
      };
    });
}

function aggregateByMonth(
  raw: { label: string; cals: number; date: string }[],
  monthLabels: string[]
): { label: string; cals: number; date: string }[] {
  const months: Record<string, { total: number; count: number; lastDate: string }> = {};
  raw.forEach((d) => {
    const key = d.date.substring(0, 7);
    if (!months[key]) months[key] = { total: 0, count: 0, lastDate: d.date };
    months[key].total += d.cals;
    months[key].count += 1;
    months[key].lastDate = d.date;
  });
  return Object.entries(months)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, m]) => ({
      label: monthLabels[parseInt(key.split('-')[1]) - 1],
      cals: Math.round(m.total / m.count),
      date: m.lastDate,
    }));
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
  goalLine: { fontSize: 12 },
  chartArea: {
    height: 140,
    justifyContent: 'flex-end',
    position: 'relative',
  },
  goalDash: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
    height: 120,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '70%',
    minHeight: 4,
  },
  barValue: {
    fontSize: 8,
    fontWeight: '600',
    marginBottom: 3,
  },
  barLabel: {
    fontSize: 9,
    marginTop: 6,
  },
});

import { getLocalToday } from './date';

/**
 * Returns a filtered list of entries within the last N days from today.
 */
export function filterByDays<T extends { date: string }>(
  entries: T[],
  days: number
): T[] {
  const today = new Date(getLocalToday() + 'T12:00:00');
  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().split('T')[0];
  return entries.filter((e) => e.date >= cutoffStr);
}

/**
 * Groups entries by week and returns averaged values.
 * Useful for 3M view where daily points are too dense.
 */
export function groupByWeek<T extends { date: string }>(
  entries: T[],
  valueKey: keyof T
): { date: string; value: number }[] {
  if (entries.length === 0) return [];

  const weeks: Record<string, { total: number; count: number; lastDate: string }> = {};

  entries.forEach((e) => {
    const d = new Date(e.date + 'T12:00:00');
    // ISO week start (Monday)
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const weekStart = new Date(d);
    weekStart.setDate(diff);
    const key = weekStart.toISOString().split('T')[0];

    if (!weeks[key]) weeks[key] = { total: 0, count: 0, lastDate: e.date };
    weeks[key].total += Number(e[valueKey]) || 0;
    weeks[key].count += 1;
    weeks[key].lastDate = e.date;
  });

  return Object.entries(weeks)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, w]) => ({ date: w.lastDate, value: Math.round(w.total / w.count) }));
}

/**
 * Groups entries by month and returns averaged values.
 * Useful for 1Y view.
 */
export function groupByMonth<T extends { date: string }>(
  entries: T[],
  valueKey: keyof T
): { date: string; value: number }[] {
  if (entries.length === 0) return [];

  const months: Record<string, { total: number; count: number; lastDate: string }> = {};

  entries.forEach((e) => {
    const key = e.date.substring(0, 7); // YYYY-MM
    if (!months[key]) months[key] = { total: 0, count: 0, lastDate: e.date };
    months[key].total += Number(e[valueKey]) || 0;
    months[key].count += 1;
    months[key].lastDate = e.date;
  });

  return Object.entries(months)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, m]) => ({ date: m.lastDate, value: Math.round(m.total / m.count) }));
}

/**
 * Smart aggregation: picks the right grouping based on entry count.
 * - <= 14 entries: show raw
 * - <= 90 entries: group by week
 * - > 90: group by month
 */
export function smartAggregate<T extends { date: string }>(
  entries: T[],
  valueKey: keyof T
): { date: string; value: number }[] {
  if (entries.length <= 14) {
    return entries.map((e) => ({ date: e.date, value: Number(e[valueKey]) || 0 }));
  }
  if (entries.length <= 90) {
    return groupByWeek(entries, valueKey);
  }
  return groupByMonth(entries, valueKey);
}

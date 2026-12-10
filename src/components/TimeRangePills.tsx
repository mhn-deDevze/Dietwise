import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Text } from './AppText';
import { useTheme } from '../theme';

export type TimeRange = '1W' | '1M' | '3M' | '1Y';

const RANGES: { key: TimeRange; label: string; days: number }[] = [
  { key: '1W', label: '1W', days: 7 },
  { key: '1M', label: '1M', days: 30 },
  { key: '3M', label: '3M', days: 90 },
  { key: '1Y', label: '1Y', days: 365 },
];

export function getDaysForRange(range: TimeRange): number {
  return RANGES.find((r) => r.key === range)?.days ?? 7;
}

interface Props {
  selected: TimeRange;
  onChange: (range: TimeRange) => void;
}

export default function TimeRangePills({ selected, onChange }: Props) {
  const { colors: c } = useTheme();

  return (
    <View style={s.row}>
      {RANGES.map((r) => {
        const active = selected === r.key;
        return (
          <TouchableOpacity
            key={r.key}
            onPress={() => onChange(r.key)}
            style={[
              s.pill,
              { backgroundColor: active ? c.primary : c.surfaceElevated },
            ]}
          >
            <Text
              style={[
                s.pillText,
                { color: active ? '#fff' : c.textSecondary },
              ]}
            >
              {r.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
});

import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './AppText';
import { typography, spacing, useTheme } from '../theme';

interface MacroBarProps {
  label: string;
  current: number;
  goal: number;
  color: string;
  unit?: string;
}

export default function MacroBar({
  label,
  current,
  goal,
  color,
  unit = 'g',
}: MacroBarProps) {
  const { colors } = useTheme();
  const percentage = Math.min(current / Math.max(goal, 1), 1);

  const ds = useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    label: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    value: {
      flexDirection: 'row',
    },
    valueBold: {
      ...typography.bodySmall,
      fontWeight: '700',
    },
    valueGoal: {
      ...typography.caption,
      color: colors.textMuted,
    },
    barContainer: {
      width: '100%',
    },
    barTrack: {
      width: '100%',
      height: 6,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 3,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 3,
      minWidth: 4,
    },
  }), [colors]);

  return (
    <View style={ds.container}>
      <View style={ds.header}>
        <Text style={ds.label}>{label}</Text>
        <Text style={ds.value}>
          <Text style={[ds.valueBold, { color }]}>{Math.round(current)}</Text>
          <Text style={ds.valueGoal}>/{goal}{unit}</Text>
        </Text>
      </View>

      <View style={ds.barContainer}>
        <View style={ds.barTrack}>
          <View
            style={[
              ds.barFill,
              {
                backgroundColor: color,
                width: `${percentage * 100}%`,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

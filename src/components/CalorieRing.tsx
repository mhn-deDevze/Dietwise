import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './AppText';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { typography, useTheme } from '../theme';

interface CalorieRingProps {
  consumed: number;
  goal: number;
  size?: number;
  strokeWidth?: number;
}

export default function CalorieRing({
  consumed,
  goal,
  size = 220,
  strokeWidth = 14,
}: CalorieRingProps) {
  const { colors } = useTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const rawPercentage = consumed / Math.max(goal, 1);
  const percentage = Math.min(rawPercentage, 1);
  const strokeDashoffset = circumference - percentage * circumference;

  // Dynamic ring color: Green → Yellow → Orange → Red
  const getRingColors = (): [string, string] => {
    if (rawPercentage >= 1.0)  return ['#FF3B30', '#E0312B']; // Over limit — Red
    if (rawPercentage >= 0.85) return ['#FF6B3D', '#FF5722']; // Warning — Deep Orange
    if (rawPercentage >= 0.65) return ['#FF7A45', '#FF8C00']; // Caution — Orange
    if (rawPercentage >= 0.45) return ['#FFCC00', '#F5B800']; // Moderate — Yellow
    if (rawPercentage >= 0.25) return ['#8BC34A', '#7CB342']; // Good — Light Green
    return ['#4CAF50', '#43A047']; // Start — Green
  };
  const [ringStart, ringEnd] = getRingColors();

  const ds = useMemo(() => StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerContent: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    consumedLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      marginBottom: 2,
    },
    consumedNumberRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
    },
    consumedNumber: {
      fontSize: 48,
      fontWeight: '800',
      letterSpacing: -1,
      color: colors.textPrimary,
    },
    kcalLabel: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.textPrimary,
      marginLeft: 4,
    },
    remainingText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.textSecondary,
      marginTop: 4,
    },
  }), [colors]);

  return (
    <View style={[ds.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <LinearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={ringStart} stopOpacity="1" />
            <Stop offset="1" stopColor={ringEnd} stopOpacity="1" />
          </LinearGradient>
        </Defs>

        {/* Background track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />

        {/* Animated progress arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#ringGradient)"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>

      <View style={ds.centerContent}>
        <Text style={ds.consumedLabel}>CONSUMED</Text>
        <View style={ds.consumedNumberRow}>
          <Text style={ds.consumedNumber}>
            {Math.round(consumed).toLocaleString()}
          </Text>
          <Text style={ds.kcalLabel}>Kcal</Text>
        </View>
        <Text style={ds.remainingText}>
          {Math.max(goal - consumed, 0).toLocaleString()} left
        </Text>
      </View>
    </View>
  );
}

import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { typography, spacing, shadows, useTheme } from '../theme';
import { Meal, MealType } from '../store/useStore';

interface MealCardProps {
  meal: Meal;
  onPress?: () => void;
}

const mealIcons: Record<MealType, string> = {
  breakfast: 'sunny',
  lunch: 'restaurant',
  dinner: 'moon',
  snacks: 'cafe',
};

const mealCardBg: Record<MealType, string> = {
  breakfast: '#FEF0E8',
  lunch: '#E8F5EC',
  dinner: '#EDE8F8',
  snacks: '#FDE8E0',
};

const mealIconColors: Record<MealType, string> = {
  breakfast: '#E8956D',
  lunch: '#7EBF8E',
  dinner: '#8B7EC8',
  snacks: '#D4845A',
};

export default function MealCard({ meal, onPress }: MealCardProps) {
  const { colors } = useTheme();
  const icon = mealIcons[meal.type] || 'fast-food';
  const cardBg = mealCardBg[meal.type] || colors.surface;
  const iconColor = mealIconColors[meal.type] || colors.primary;

  const time = new Date(meal.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const foodNames = meal.foods.map((f) => f.name).join(', ');

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: cardBg }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* Left: icon + info */}
      <View style={styles.leftSection}>
        <View style={[styles.iconContainer, { backgroundColor: iconColor + '25' }]}>
          <Ionicons name={icon as any} size={20} color={iconColor} />
        </View>
        <View style={styles.info}>
          <Text style={[styles.foodNames, { color: colors.textPrimary }]} numberOfLines={1}>
            {foodNames || meal.type}
          </Text>
          <View style={styles.metaRow}>
            <Text style={[styles.time, { color: colors.textMuted }]}>{time}</Text>
            <View style={[styles.dot, { backgroundColor: colors.textMuted }]} />
            <Text style={[styles.itemCount, { color: colors.textMuted }]}>
              {meal.foods.length} item{meal.foods.length !== 1 ? 's' : ''}
            </Text>
            {meal.foods.some(f => f.warnings && f.warnings.length > 0) && (
              <>
                <View style={[styles.dot, { backgroundColor: colors.error }]} />
                <Ionicons name="warning-outline" size={14} color={colors.error} />
              </>
            )}
          </View>
        </View>
      </View>

      {/* Right: calories */}
      <View style={styles.rightSection}>
        <Text style={[styles.calories, { color: colors.textPrimary }]}>
          {Math.round(meal.totalCalories)}
        </Text>
        <Text style={[styles.kcalLabel, { color: colors.textMuted }]}>kcal</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shadows.sm,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
  },
  foodNames: {
    ...typography.body,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  time: {
    ...typography.caption,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  itemCount: {
    ...typography.caption,
  },
  rightSection: {
    alignItems: 'flex-end',
  },
  calories: {
    fontSize: 18,
    fontWeight: '700',
  },
  kcalLabel: {
    ...typography.caption,
  },
});

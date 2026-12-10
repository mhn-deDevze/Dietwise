import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, spacing, shadows } from '../theme';
import { useStore, FoodItem } from '../store/useStore';

interface Props {
  onSelectFood: (food: FoodItem) => void;
}

export default function RecentFoods({ onSelectFood }: Props) {
  const { colors: c } = useTheme();
  const recentFoods = useStore((s) => s.recentFoods);
  const favoriteFoods = useStore((s) => s.favoriteFoods);
  const toggleFavorite = useStore((s) => s.toggleFavorite);

  // Merge: favorites first, then recent (deduped)
  const recentIds = new Set(favoriteFoods.map((f) => f.id));
  const dedupedRecent = recentFoods.filter((f) => !recentIds.has(f.id));
  const allFoods = [...favoriteFoods, ...dedupedRecent];

  if (allFoods.length === 0) return null;

  const isFav = (id: string) => favoriteFoods.some((f) => f.id === id);

  return (
    <View style={[s.container, { backgroundColor: c.surface }]}>
      <Text style={[s.title, { color: c.textPrimary }]}>⭐ Quick Add</Text>
      <Text style={[s.sub, { color: c.textMuted }]}>
        Tap to re-log • Hold ♥ to favorite
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.scroll}
      >
        {allFoods.slice(0, 15).map((food) => (
          <TouchableOpacity
            key={food.id}
            style={[s.chip, { backgroundColor: c.surfaceLight }]}
            onPress={() => onSelectFood(food)}
            activeOpacity={0.7}
          >
            <View style={s.chipTop}>
              <Text style={[s.chipName, { color: c.textPrimary }]} numberOfLines={1}>
                {food.name}
              </Text>
              <TouchableOpacity
                onPress={() => toggleFavorite(food)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={isFav(food.id) ? 'heart' : 'heart-outline'}
                  size={14}
                  color={isFav(food.id) ? '#E8956D' : c.textMuted}
                />
              </TouchableOpacity>
            </View>
            <Text style={[s.chipCals, { color: c.textSecondary }]}>
              {food.calories} kcal
            </Text>
            <Text style={[s.chipPortion, { color: c.textMuted }]}>
              {food.portion}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    borderRadius: 20,
    padding: spacing.base,
    marginBottom: spacing.base,
    ...shadows.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  sub: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 12,
  },
  scroll: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    width: 120,
    padding: 10,
    borderRadius: 14,
  },
  chipTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chipName: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    marginRight: 4,
  },
  chipCals: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipPortion: {
    fontSize: 10,
    marginTop: 2,
  },
});

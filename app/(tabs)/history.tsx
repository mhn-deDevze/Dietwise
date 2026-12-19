import React, { useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { Text } from '../../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { typography, spacing, shadows, useTheme, brand, fonts } from '../../src/theme';
import { useStore, Meal } from '../../src/store/useStore';
import { formatCalories } from '../../src/utils/calories';
import { getLocalToday } from '../../src/utils/date';
import { WeeklyChart, WeightChart, WaterChart, FastingChart } from '../../src/components';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const mealMeta: Record<string, { icon: string; color: string; bg: string }> = {
  breakfast: { icon: 'sunny', color: '#E8956D', bg: '#FEF0E8' },
  lunch:     { icon: 'restaurant', color: '#7EBF8E', bg: '#E8F5EC' },
  dinner:    { icon: 'moon', color: '#8B7EC8', bg: '#EDE8F8' },
  snacks:    { icon: 'cafe', color: '#D4845A', bg: '#FDE8E0' },
};

export default function HistoryScreen() {
  const { t } = useTranslation();
  const { colors: c } = useTheme();
  const todaysMeals = useStore((s) => s.todaysMeals);
  const dailySummaries = useStore((s) => s.dailySummaries);
  const removeMeal = useStore((s) => s.removeMeal);
  const today = getLocalToday();
  const [selectedDate, setSelectedDate] = useState(today);

  const mealsForDay = useMemo(() => {
    if (selectedDate === today) return todaysMeals;
    const summary = dailySummaries.find((s) => s.date === selectedDate);
    return summary?.meals ?? [];
  }, [selectedDate, today, todaysMeals, dailySummaries]);

  const dayTotals = useMemo(
    () =>
      mealsForDay.reduce(
        (acc, meal) => ({
          calories: acc.calories + meal.totalCalories,
          protein: acc.protein + meal.totalProtein,
          carbs: acc.carbs + meal.totalCarbs,
          fat: acc.fat + meal.totalFat,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [mealsForDay]
  );

  const recentDates = useMemo(() => {
    const fromSummaries = dailySummaries.map((s) => s.date);
    const set = new Set([today, ...fromSummaries]);
    return Array.from(set).sort().reverse().slice(0, 7);
  }, [dailySummaries, today]);

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(expandedId === id ? null : id);
  };

  const confirmDelete = (meal: Meal) => {
    Alert.alert(
      t('common.delete'),
      `Delete this ${meal.type} meal?`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            if (expandedId === meal.id) setExpandedId(null);
            void removeMeal(meal.id);
          },
        },
      ],
    );
  };

  const ds = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scrollContent: {
      padding: spacing.screenHorizontal,
      paddingBottom: 110,
    },

    // Header
    header: {
      paddingTop: spacing.sm,
      paddingBottom: spacing.base,
    },
    title: {
      fontFamily: fonts.display,
      fontSize: 30,
      color: c.textPrimary,
      letterSpacing: -0.5,
    },
    dateSub: {
      fontSize: 13,
      color: c.textSecondary,
      marginTop: 2,
    },

    // Summary row
    summaryRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginBottom: spacing.sectionGap,
    },
    summaryCard: {
      flex: 1,
      borderRadius: 22,
      padding: spacing.base,
    },
    summaryLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: brand.forest,
      marginBottom: 6,
    },
    summaryValue: {
      fontFamily: fonts.display,
      fontSize: 26,
      color: brand.forest,
    },
    summaryUnit: {
      fontSize: 12,
      color: brand.forest,
      marginTop: 2,
    },

    // Day section
    dayHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    dayTitle: {
      ...typography.heading3,
      color: c.textPrimary,
    },
    dayCalories: {
      ...typography.bodySmall,
      color: c.textSecondary,
    },

    // Meal card — collapsed
    mealCard: {
      borderRadius: 16,
      marginBottom: spacing.itemGap,
      overflow: 'hidden',
    },
    mealCardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      gap: 12,
    },
    mealIconBubble: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mealInfo: {
      flex: 1,
    },
    mealName: {
      ...typography.body,
      color: c.textPrimary,
      fontWeight: '600',
    },
    mealTimeMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 2,
    },
    mealTime: {
      ...typography.caption,
      color: c.textMuted,
    },
    metaDot: {
      width: 3,
      height: 3,
      borderRadius: 1.5,
      backgroundColor: c.textMuted,
    },
    itemCount: {
      ...typography.caption,
      color: c.textMuted,
    },
    mealCals: {
      alignItems: 'flex-end',
    },
    mealCalsValue: {
      fontSize: 16,
      fontWeight: '700',
      color: c.textPrimary,
    },
    mealCalsUnit: {
      ...typography.caption,
      color: c.textMuted,
    },
    chevron: {
      marginLeft: 4,
    },

    // Expanded detail
    expandedDetail: {
      paddingHorizontal: 14,
      paddingBottom: 14,
    },
    divider: {
      height: 1,
      backgroundColor: 'rgba(0,0,0,0.06)',
      marginBottom: 12,
    },
    foodRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      gap: 10,
    },
    foodDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    foodName: {
      ...typography.bodySmall,
      color: c.textPrimary,
      flex: 1,
    },
    foodCals: {
      ...typography.bodySmall,
      color: c.textSecondary,
      fontWeight: '600',
    },
    macroPillsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: 4,
      marginBottom: 10,
    },
    macroPill: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 8,
      borderRadius: 12,
    },
    macroPillValue: {
      fontSize: 14,
      fontWeight: '700',
    },
    macroPillLabel: {
      fontSize: 10,
      fontWeight: '500',
      opacity: 0.8,
      marginTop: 1,
    },
    deleteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      marginTop: 4,
      borderRadius: 12,
      backgroundColor: c.error + '12',
    },
    deleteText: {
      fontSize: 13,
      fontWeight: '600',
      color: c.error,
    },

    // Empty
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing['4xl'],
      gap: spacing.md,
    },
    emptyText: {
      ...typography.body,
      color: c.textMuted,
      textAlign: 'center',
    },
  }), [c]);

  return (
    <SafeAreaView style={ds.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={ds.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={ds.header}>
          <Text style={ds.title}>{t('history.title')}</Text>
          <Text style={ds.dateSub}>
            {new Date(selectedDate + 'T12:00:00').toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </Text>
        </View>

        {/* Date picker — last 7 days with logged data */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
          {recentDates.map((date) => {
            const active = date === selectedDate;
            const label =
              date === today
                ? t('history.today')
                : new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            return (
              <TouchableOpacity
                key={date}
                onPress={() => {
                  setExpandedId(null);
                  setSelectedDate(date);
                }}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  marginRight: 8,
                  backgroundColor: active ? c.primary : c.surface,
                  borderWidth: 1,
                  borderColor: active ? c.primary : c.border,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: active ? '#fff' : c.textSecondary }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Summary */}
        <View style={ds.summaryRow}>
          <View style={[ds.summaryCard, { backgroundColor: brand.tangerine }]}>
            <Text style={ds.summaryLabel}>{t('foodDetail.calories')}</Text>
            <Text style={ds.summaryValue}>{formatCalories(dayTotals.calories)}</Text>
            <Text style={ds.summaryUnit}>{t('home.kcal')}</Text>
          </View>
          <View style={[ds.summaryCard, { backgroundColor: brand.coral }]}>
            <Text style={ds.summaryLabel}>{t('home.protein')}</Text>
            <Text style={ds.summaryValue}>{Math.round(dayTotals.protein)}</Text>
            <Text style={ds.summaryUnit}>{t('home.grams')}</Text>
          </View>
          <View style={[ds.summaryCard, { backgroundColor: brand.sun }]}>
            <Text style={ds.summaryLabel}>{t('home.carbs')}</Text>
            <Text style={ds.summaryValue}>{Math.round(dayTotals.carbs)}</Text>
            <Text style={ds.summaryUnit}>{t('home.grams')}</Text>
          </View>
        </View>

        {/* Weekly Chart */}
        <WeeklyChart />

        {/* Weight Chart */}
        <WeightChart />

        {/* Water Chart */}
        <WaterChart />

        {/* Fasting Chart */}
        <FastingChart />

        {/* Today section */}
        <View style={ds.dayHeader}>
          <Text style={ds.dayTitle}>{selectedDate === today ? t('history.today') : t('history.title')}</Text>
          <Text style={ds.dayCalories}>
            {formatCalories(dayTotals.calories)} {t('home.kcal')}
          </Text>
        </View>

        {mealsForDay.length > 0 ? (
          mealsForDay.map((meal) => {
            const meta = mealMeta[meal.type] || mealMeta.snacks;
            const isExpanded = expandedId === meal.id;
            const time = new Date(meal.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <View
                key={meal.id}
                style={[ds.mealCard, { backgroundColor: meta.bg }]}
              >
                {/* Collapsed top row — always visible */}
                <TouchableOpacity
                  style={ds.mealCardTop}
                  activeOpacity={0.8}
                  onPress={() => toggleExpand(meal.id)}
                >
                  <View style={[ds.mealIconBubble, { backgroundColor: meta.color + '25' }]}>
                    <Ionicons name={meta.icon as any} size={20} color={meta.color} />
                  </View>
                  <View style={ds.mealInfo}>
                    <Text style={ds.mealName} numberOfLines={1}>
                      {meal.foods.map((f) => f.name).join(', ') || meal.type}
                    </Text>
                    <View style={ds.mealTimeMeta}>
                      <Text style={ds.mealTime}>{time}</Text>
                      <View style={ds.metaDot} />
                      <Text style={ds.itemCount}>
                        {meal.foods.length} item{meal.foods.length !== 1 ? 's' : ''}
                      </Text>
                    </View>
                  </View>
                  <View style={ds.mealCals}>
                    <Text style={ds.mealCalsValue}>{formatCalories(meal.totalCalories)}</Text>
                    <Text style={ds.mealCalsUnit}>{t('home.kcal')}</Text>
                  </View>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={c.textMuted}
                    style={ds.chevron}
                  />
                </TouchableOpacity>

                {/* Expanded detail */}
                {isExpanded && (
                  <View style={ds.expandedDetail}>
                    <View style={ds.divider} />

                    {/* Individual food items */}
                    {meal.foods.map((food) => (
                      <View key={food.id} style={ds.foodRow}>
                        <View style={[ds.foodDot, { backgroundColor: meta.color }]} />
                        <Text style={ds.foodName} numberOfLines={1}>{food.name}</Text>
                        <Text style={ds.foodCals}>{food.calories} kcal</Text>
                      </View>
                    ))}

                    {/* Macro pills */}
                    <View style={ds.macroPillsRow}>
                      <View style={[ds.macroPill, { backgroundColor: c.cardFat }]}>
                        <Text style={[ds.macroPillValue, { color: '#0E3B2E' }]}>
                          {Math.round(meal.totalFat)}g
                        </Text>
                        <Text style={[ds.macroPillLabel, { color: '#0E3B2E' }]}>
                          {t('home.fat')}
                        </Text>
                      </View>
                      <View style={[ds.macroPill, { backgroundColor: c.cardProtein }]}>
                        <Text style={[ds.macroPillValue, { color: '#0E3B2E' }]}>
                          {Math.round(meal.totalProtein)}g
                        </Text>
                        <Text style={[ds.macroPillLabel, { color: '#0E3B2E' }]}>
                          {t('home.protein')}
                        </Text>
                      </View>
                      <View style={[ds.macroPill, { backgroundColor: c.cardCarbs }]}>
                        <Text style={[ds.macroPillValue, { color: '#0E3B2E' }]}>
                          {Math.round(meal.totalCarbs)}g
                        </Text>
                        <Text style={[ds.macroPillLabel, { color: '#0E3B2E' }]}>
                          {t('home.carbs')}
                        </Text>
                      </View>
                    </View>

                    {selectedDate === today ? (
                      <TouchableOpacity
                        style={ds.deleteRow}
                        onPress={() => confirmDelete(meal)}
                      >
                        <Ionicons name="trash-outline" size={16} color={c.error} />
                        <Text style={ds.deleteText}>{t('common.delete')} Meal</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              </View>
            );
          })
        ) : (
          <View style={ds.emptyState}>
            <Ionicons name="document-text-outline" size={48} color={c.textMuted} />
            <Text style={ds.emptyText}>{t('history.noHistory')}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

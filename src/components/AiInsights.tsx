import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, spacing, shadows } from '../theme';
import { useStore } from '../store/useStore';
import { generateDailyInsights } from '../services/ai';
import { getLocalToday } from '../utils/date';

export default function AiInsights() {
  const { colors: c } = useTheme();
  const profile = useStore((s) => s.profile);
  const todaysMeals = useStore((s) => s.todaysMeals);
  const dailyInsight = useStore((s) => s.dailyInsight);
  const setDailyInsight = useStore((s) => s.setDailyInsight);
  const dismissDailyInsight = useStore((s) => s.dismissDailyInsight);

  const [loading, setLoading] = useState(false);
  const todayStr = getLocalToday();

  useEffect(() => {
    // Only generate if user is premium, hasn't dismissed today, and no insight generated yet for today
    if (!profile.isPremium) return;
    if (dailyInsight.dismissed && dailyInsight.date === todayStr) return;
    if (dailyInsight.text && dailyInsight.date === todayStr) return;
    if (todaysMeals.length === 0) return; // Need some data to analyze

    let isMounted = true;
    
    async function fetchInsights() {
      setLoading(true);
      try {
        const insight = await generateDailyInsights(todaysMeals, profile.isPremium);
        if (isMounted) {
          setDailyInsight(insight);
        }
      } catch (err) {
        console.error('Error generating insights', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchInsights();
    return () => { isMounted = false; };
  }, [todaysMeals, profile.isPremium, dailyInsight.date, dailyInsight.dismissed, todayStr, setDailyInsight]);

  // Don't render if dismissed, or free user, or empty data
  if (!profile.isPremium) return null;
  if (dailyInsight.dismissed && dailyInsight.date === todayStr) return null;
  if (!dailyInsight.text && !loading) return null;

  return (
    <View style={[s.card, { backgroundColor: c.surfaceElevated }]}>
      <View style={s.header}>
        <View style={s.titleRow}>
          <Ionicons name="sparkles" size={16} color={c.primary} />
          <Text style={[s.title, { color: c.textPrimary }]}>NutriSnap Insight</Text>
        </View>
        <TouchableOpacity onPress={dismissDailyInsight} style={s.closeBtn}>
          <Ionicons name="close" size={18} color={c.textSecondary} />
        </TouchableOpacity>
      </View>
      
      {loading ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="small" color={c.primary} />
          <Text style={[s.loadingText, { color: c.textSecondary }]}>Analyzing your day...</Text>
        </View>
      ) : (
        <Text style={[s.body, { color: c.textSecondary }]}>{dailyInsight.text}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 16,
    marginBottom: spacing.itemGap,
    ...shadows.sm,
    borderWidth: 1,
    borderColor: 'rgba(212, 132, 90, 0.2)', // primary color at 20% opacity
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  loadingText: {
    fontSize: 13,
  },
  body: {
    fontSize: 13,
    lineHeight: 18,
  },
});

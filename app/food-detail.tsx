import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Text, TextInput } from '../src/components/AppText';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeGoBack } from '../src/utils/navigation';
import * as ImagePicker from 'expo-image-picker';
import { colors as staticColors, typography, spacing, shadows, useTheme } from '../src/theme';
import { useStore, FoodItem, MealType, Meal } from '../src/store/useStore';
import { formatCalories, generateId } from '../src/utils/calories';
import { sanitizeText } from '../src/utils/sanitize';
import { analyzeMealText, analyzeMealImage } from '../src/services/ai';
import ReportAiSheet from '../src/components/ReportAiSheet';

export default function FoodDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scanResults = useStore((s) => s.scanResults);
  const scanConfidence = useStore((s) => s.scanConfidence);
  const scanImageUri = useStore((s) => s.scanImageUri);
  const clearScanResults = useStore((s) => s.clearScanResults);
  const addMeal = useStore((s) => s.addMeal);
  const [selectedMealType, setSelectedMealType] = useState<MealType>('lunch');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAppendingAI, setIsAppendingAI] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const hasAiResult = scanResults.length > 0;
  const emptyManualFood = (): FoodItem => ({
    id: generateId(),
    name: '',
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    portion: '1 serving',
  });
  const [foods, setFoods] = useState<FoodItem[]>(
    scanResults.length > 0 ? scanResults : [emptyManualFood()]
  );

  const totalCalories = foods.reduce((sum, f) => sum + f.calories, 0);
  const totalProtein = foods.reduce((sum, f) => sum + f.protein, 0);
  const totalCarbs = foods.reduce((sum, f) => sum + f.carbs, 0);
  const totalFat = foods.reduce((sum, f) => sum + f.fat, 0);

  const mealTypes: { type: MealType; label: string; icon: string }[] = [
    { type: 'breakfast', label: t('home.breakfast'), icon: 'sunny-outline' },
    { type: 'lunch', label: t('home.lunch'), icon: 'restaurant-outline' },
    { type: 'dinner', label: t('home.dinner'), icon: 'moon-outline' },
    { type: 'snacks', label: t('home.snacks'), icon: 'cafe-outline' },
  ];

  const checkScanLimit = (): boolean => {
    const store = useStore.getState();
    if (store.profile.isPremium) return true;
    if (store.profile.nutriCoins < 3) {
      Alert.alert(
        'Not Enough NutriCoins 🪙',
        `You need 3 NutriCoins per scan.\n\nYour balance: ${store.profile.nutriCoins} 🪙\n\nEarn more by maintaining your streak or visit the shop.`,
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: 'Open Shop', onPress: () => router.push('/shop' as any) },
        ]
      );
      return false;
    }
    return true;
  };

  const canSaveMeal =
    foods.length > 0 && foods.some((f) => (sanitizeText(f.name) || '').length > 0);

  const handleSaveMeal = async () => {
    if (!canSaveMeal) {
      Alert.alert(
        t('common.error', 'Error'),
        t('foodDetail.addFoodFirst', { defaultValue: 'Add at least one food with a name before saving.' })
      );
      return;
    }

    const sanitizedFoods = foods
      .map((f) => ({
        ...f,
        name: sanitizeText(f.name) || '',
        portion: sanitizeText(f.portion) || '1 serving',
      }))
      .filter((f) => f.name.length > 0);

    if (sanitizedFoods.length === 0) {
      Alert.alert(
        t('common.error', 'Error'),
        t('foodDetail.addFoodFirst', { defaultValue: 'Add at least one food with a name before saving.' })
      );
      return;
    }

    const mealTotals = sanitizedFoods.reduce(
      (acc, f) => ({
        calories: acc.calories + f.calories,
        protein: acc.protein + f.protein,
        carbs: acc.carbs + f.carbs,
        fat: acc.fat + f.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );

    const mealData: Meal = {
      id: generateId(),
      type: selectedMealType,
      foods: sanitizedFoods,
      totalCalories: mealTotals.calories,
      totalProtein: mealTotals.protein,
      totalCarbs: mealTotals.carbs,
      totalFat: mealTotals.fat,
      createdAt: new Date().toISOString(),
    };
    if (scanImageUri) {
      mealData.imageUri = scanImageUri;
    }

    try {
      await addMeal(mealData);
      foods.forEach((food) => useStore.getState().addToRecent(food));
      clearScanResults();
      safeGoBack(router, '/(tabs)');
    } catch {
      Alert.alert(t('common.error', 'Error'), t('common.error', 'Could not save meal.'));
    }
  };

  const handleRemoveFood = (foodId: string) => {
    setFoods((prev) => prev.filter((f) => f.id !== foodId));
    if (editingId === foodId) setEditingId(null);
  };

  const handleUpdateFood = (foodId: string, updates: Partial<FoodItem>) => {
    setFoods((prev) =>
      prev.map((f) => (f.id === foodId ? { ...f, ...updates } : f))
    );
  };

  const handleAddManual = () => {
    const newItem: FoodItem = {
      id: generateId(),
      name: '',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      portion: '1 serving',
    };
    setFoods((prev) => [...prev, newItem]);
    setEditingId(newItem.id);
  };

  const handleAddFromCamera = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) {
      Alert.alert(t('common.error', 'Permission required'), 'We need access to your camera to take a snap.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      if (!checkScanLimit()) return;
      const asset = result.assets[0];
      if (asset.base64) {
        setIsAppendingAI(true);
        try {
          const store = useStore.getState();
          const base64Uri = `data:image/jpeg;base64,${asset.base64}`;
          const aiResult = await analyzeMealImage(base64Uri, store.profile.isPremium);
          if (aiResult.foods && aiResult.foods.length > 0) {
            setFoods((prev) => [...prev, ...aiResult.foods]);
            if (typeof aiResult.nutriCoins === 'number') {
              store.updateProfile({ nutriCoins: aiResult.nutriCoins });
            }
          } else {
            Alert.alert(t('common.error', 'No Food Detected'), "We couldn't identify any food in that image.");
          }
        } catch (e) {
          Alert.alert(t('common.error', 'Error'), 'Failed to analyze image.');
        } finally {
          setIsAppendingAI(false);
        }
      }
    }
  };

  const [showAddOptions, setShowAddOptions] = useState(false);

  const handleGenerateMacros = async (foodId: string, currentName: string, currentPortion: string) => {
    const query = `${currentPortion} ${currentName}`.trim();
    if (!query) return;
    if (!checkScanLimit()) return;

    setGeneratingId(foodId);
    try {
      const store = useStore.getState();
      const result = await analyzeMealText(query, store.profile.isPremium);
      if (result.foods && result.foods.length > 0) {
        const topHit = result.foods[0];
        handleUpdateFood(foodId, {
          name: topHit.name,
          portion: topHit.portion,
          calories: topHit.calories,
          protein: topHit.protein,
          carbs: topHit.carbs,
          fat: topHit.fat,
        });
        if (typeof result.nutriCoins === 'number') {
          store.updateProfile({ nutriCoins: result.nutriCoins });
        }
      }
    } catch (e) {
      console.error('Failed to generate macros:', e);
      Alert.alert(t('common.error', 'Error'), 'Could not generate nutritional info.');
    } finally {
      setGeneratingId(null);
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return colors.success;
    if (confidence >= 0.5) return '#F59E0B';
    return colors.error;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => safeGoBack(router, '/(tabs)')}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{t('foodDetail.title')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Confidence Badge */}
        {scanConfidence > 0 && (
          <View style={styles.confidenceRow}>
            <View
              style={[
                styles.confidenceBadge,
                { backgroundColor: getConfidenceColor(scanConfidence) + '20' },
              ]}
            >
              <Ionicons
                name="sparkles"
                size={14}
                color={getConfidenceColor(scanConfidence)}
              />
              <Text
                style={[
                  styles.confidenceText,
                  { color: getConfidenceColor(scanConfidence) },
                ]}
              >
                {t('foodDetail.confidence', {
                  score: Math.round(scanConfidence * 100),
                })}
              </Text>
            </View>
          </View>
        )}

        {hasAiResult && (
          <TouchableOpacity
            style={styles.reportRow}
            onPress={() => setReportOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Report this AI result"
          >
            <Ionicons name="flag-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.reportText, { color: colors.textSecondary }]}>
              AI estimate, check before saving. Report a problem
            </Text>
          </TouchableOpacity>
        )}

        {/* Meal Type Selector */}
        <Text style={styles.sectionLabel}>{t('foodDetail.mealType')}</Text>
        <View style={styles.mealTypeRow}>
          {mealTypes.map((mt) => (
            <TouchableOpacity
              key={mt.type}
              style={[
                styles.mealTypeChip,
                selectedMealType === mt.type && styles.mealTypeChipActive,
              ]}
              onPress={() => setSelectedMealType(mt.type)}
            >
              <Ionicons
                name={mt.icon as any}
                size={16}
                color={selectedMealType === mt.type ? colors.white : colors.textSecondary}
              />
              <Text
                style={[
                  styles.mealTypeText,
                  selectedMealType === mt.type && styles.mealTypeTextActive,
                ]}
              >
                {mt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Food Items */}
        <Text style={styles.sectionLabel}>{t('foodDetail.detectedFoods')}</Text>
        {foods.map((food) => (
          <View key={food.id} style={styles.foodCard}>
            <View style={styles.foodCardHeader}>
              {editingId === food.id ? (
                <TextInput
                  style={styles.foodNameInput}
                  value={food.name}
                  maxLength={50}
                  onChangeText={(text) => handleUpdateFood(food.id, { name: text })}
                  placeholder={t('foodDetail.itemName')}
                  placeholderTextColor={colors.textMuted}
                  autoFocus
                />
              ) : (
                <TouchableOpacity
                  style={styles.foodNameTouchable}
                  onPress={() => setEditingId(food.id)}
                >
                  <Text style={styles.foodName}>
                    {food.name || t('foodDetail.itemName')}
                  </Text>
                  <Ionicons name="pencil-outline" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => handleRemoveFood(food.id)}>
                <Ionicons name="close-circle" size={22} color={colors.error} />
              </TouchableOpacity>
            </View>

            {/* Portion */}
            {editingId === food.id ? (
              <TextInput
                style={styles.portionInput}
                value={food.portion}
                maxLength={30}
                onChangeText={(text) => handleUpdateFood(food.id, { portion: text })}
                placeholder="e.g. 1 cup, 200g"
                placeholderTextColor={colors.textMuted}
              />
            ) : (
              <TouchableOpacity onPress={() => setEditingId(food.id)}>
                <Text style={styles.foodPortion}>{food.portion}</Text>
              </TouchableOpacity>
            )}

            {/* Health Warnings */}
            {food.warnings && food.warnings.length > 0 && (
              <View style={styles.warningsContainer}>
                {food.warnings.map((warn, i) => (
                  <View key={`warn-${i}`} style={styles.warningRow}>
                    <Ionicons name="warning" size={16} color={colors.error} />
                    <Text style={[styles.warningText, { color: colors.error }]}>{warn}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Macros */}
            {editingId === food.id ? (
              <View style={styles.editMacrosGrid}>
                <View style={styles.editMacroItem}>
                  <Text style={styles.editMacroLabel}>{t('home.kcal')}</Text>
                  <TextInput
                    style={styles.editMacroInput}
                    value={String(food.calories)}
                    maxLength={5}
                    onChangeText={(text) =>
                      handleUpdateFood(food.id, { calories: Math.min(99999, parseInt(text.replace(/[^0-9]/g, '')) || 0) })
                    }
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.editMacroItem}>
                  <Text style={[styles.editMacroLabel, { color: colors.protein }]}>
                    {t('home.protein')}
                  </Text>
                  <TextInput
                    style={[styles.editMacroInput, { borderColor: colors.protein }]}
                    value={String(food.protein)}
                    maxLength={4}
                    onChangeText={(text) =>
                      handleUpdateFood(food.id, { protein: Math.min(9999, parseInt(text.replace(/[^0-9]/g, '')) || 0) })
                    }
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.editMacroItem}>
                  <Text style={[styles.editMacroLabel, { color: colors.carbs }]}>
                    {t('home.carbs')}
                  </Text>
                  <TextInput
                    style={[styles.editMacroInput, { borderColor: colors.carbs }]}
                    value={String(food.carbs)}
                    maxLength={4}
                    onChangeText={(text) =>
                      handleUpdateFood(food.id, { carbs: Math.min(9999, parseInt(text.replace(/[^0-9]/g, '')) || 0) })
                    }
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.editMacroItem}>
                  <Text style={[styles.editMacroLabel, { color: colors.fat }]}>
                    {t('home.fat')}
                  </Text>
                  <TextInput
                    style={[styles.editMacroInput, { borderColor: colors.fat }]}
                    value={String(food.fat)}
                    maxLength={4}
                    onChangeText={(text) =>
                      handleUpdateFood(food.id, { fat: Math.min(9999, parseInt(text.replace(/[^0-9]/g, '')) || 0) })
                    }
                    keyboardType="numeric"
                  />
                </View>
              </View>
            ) : (
              // Pastel macro chips — 3 columns matching reference image
              <TouchableOpacity
                style={styles.foodMacros}
                onPress={() => setEditingId(food.id)}
              >
                <View style={[styles.macroPill, { backgroundColor: colors.cardFat }]}>
                  <Text style={[styles.macroPillValue, { color: '#0E3B2E' }]}>{food.fat}g</Text>
                  <Text style={[styles.macroPillLabel, { color: '#0E3B2E' }]}>{t('home.fat')}</Text>
                </View>
                <View style={[styles.macroPill, { backgroundColor: colors.cardProtein }]}>
                  <Text style={[styles.macroPillValue, { color: '#0E3B2E' }]}>{food.protein}g</Text>
                  <Text style={[styles.macroPillLabel, { color: '#0E3B2E' }]}>{t('home.protein')}</Text>
                </View>
                <View style={[styles.macroPill, { backgroundColor: colors.cardCarbs }]}>
                  <Text style={[styles.macroPillValue, { color: '#0E3B2E' }]}>{food.carbs}g</Text>
                  <Text style={[styles.macroPillLabel, { color: '#0E3B2E' }]}>{t('home.carbs')}</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Action buttons */}
            {editingId === food.id && (
              <View style={styles.editActionRow}>
                <TouchableOpacity
                  style={styles.aiGenerateButton}
                  onPress={() => handleGenerateMacros(food.id, food.name, food.portion)}
                  disabled={generatingId === food.id}
                >
                  {generatingId === food.id ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={16} color={colors.primary} />
                      <Text style={styles.aiGenerateText}>Auto-Fill</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.doneEditButton}
                  onPress={() => setEditingId(null)}
                >
                  <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                  <Text style={styles.doneEditText}>{t('common.done')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}

        {/* Add Item — inline method picker (no Alert, matches MFP/Yazio pattern) */}
        {!showAddOptions ? (
          <TouchableOpacity
            style={[styles.addItemButton, { borderColor: colors.primary }]}
            onPress={() => setShowAddOptions(true)}
          >
            <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
            <Text style={[styles.addItemText, { color: colors.primary }]}>{t('foodDetail.addItem')}</Text>
          </TouchableOpacity>
        ) : (
          <View style={[styles.addOptionsRow, { backgroundColor: colors.surfaceLight }]}>
            <TouchableOpacity
              style={[styles.addOptionBtn, { backgroundColor: colors.surface }]}
              onPress={() => { setShowAddOptions(false); handleAddManual(); }}
            >
              <Ionicons name="create-outline" size={20} color={colors.primary} />
              <Text style={[styles.addOptionLabel, { color: colors.textPrimary }]}>Manual Entry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.addOptionBtn, { backgroundColor: colors.surface }]}
              onPress={() => { setShowAddOptions(false); handleAddFromCamera(); }}
            >
              <Ionicons name="camera-outline" size={20} color={colors.primary} />
              <Text style={[styles.addOptionLabel, { color: colors.textPrimary }]}>Take a Snap</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addOptionClose}
              onPress={() => setShowAddOptions(false)}
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        {isAppendingAI && (
          <View style={styles.appendingOverlay}>
             <ActivityIndicator size="large" color={colors.primary} />
             <Text style={styles.appendingText}>Analyzing Snap...</Text>
          </View>
        )}
      </ScrollView>

      {/* Bottom Bar */}
      <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <View style={styles.totalRow}>
          <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>{t('foodDetail.totalCalories')}</Text>
          <Text style={[styles.totalValue, { color: colors.primary }]}>
            {formatCalories(totalCalories)} {t('home.kcal')}
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.saveButton,
            {
              backgroundColor: canSaveMeal ? colors.navPill : colors.surfaceLight,
            },
          ]}
          onPress={handleSaveMeal}
          disabled={!canSaveMeal}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSaveMeal }}
          accessibilityLabel={t('foodDetail.saveMeal')}
        >
          <Ionicons name="checkmark" size={22} color={canSaveMeal ? colors.navPillText : colors.textMuted} />
          <Text style={[styles.saveButtonText, { color: canSaveMeal ? colors.navPillText : colors.textMuted }]}>{t('foodDetail.saveMeal')}</Text>
        </TouchableOpacity>
      </View>
    <ReportAiSheet
        visible={reportOpen}
        foods={foods.map((f) => ({ name: f.name, calories: f.calories }))}
        onClose={() => setReportOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenHorizontal,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    ...typography.heading3,
    color: staticColors.textPrimary,
  },
  scrollContent: {
    padding: spacing.screenHorizontal,
    paddingBottom: 200,
  },
  sectionLabel: {
    ...typography.label,
    color: staticColors.textMuted,
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
  },

  // Confidence badge
  reportRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingVertical: 8, marginBottom: 4 },
    reportText: { fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
    confidenceRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  confidenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 20,
  },
  confidenceText: {
    ...typography.bodySmall,
    fontWeight: typography.weights.semibold,
  },

  // Meal type selector
  mealTypeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  mealTypeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: staticColors.surface,
    borderWidth: 1,
    borderColor: staticColors.border,
  },
  mealTypeChipActive: {
    backgroundColor: staticColors.primary,
    borderColor: staticColors.primary,
  },
  mealTypeText: {
    ...typography.bodySmall,
    color: staticColors.textSecondary,
  },
  mealTypeTextActive: {
    color: staticColors.white,
    fontWeight: typography.weights.semibold,
  },

  // Food card
  foodCard: {
    backgroundColor: staticColors.surface,
    borderRadius: spacing.cardRadius,
    padding: spacing.base,
    marginBottom: spacing.itemGap,
    ...shadows.sm,
  },
  foodCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  foodName: {
    ...typography.subtitle,
    color: staticColors.textPrimary,
  },
  foodNameTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: spacing.sm,
  },
  foodNameInput: {
    ...typography.subtitle,
    color: staticColors.textPrimary,
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: staticColors.primary,
    paddingVertical: 2,
    marginRight: spacing.sm,
  },
  foodPortion: {
    ...typography.caption,
    color: staticColors.textSecondary,
    marginBottom: spacing.md,
  },
  portionInput: {
    ...typography.caption,
    color: staticColors.textSecondary,
    borderBottomWidth: 1,
    borderBottomColor: staticColors.border,
    paddingVertical: 2,
    marginBottom: spacing.md,
  },
  warningsContainer: {
    backgroundColor: staticColors.error + '15',
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: spacing.md,
    gap: 4,
  },
  warningRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-start',
  },
  warningText: {
    flex: 1,
    ...typography.caption,
    fontWeight: '600',
    lineHeight: 18,
  },
  foodMacros: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  // Pastel macro pill chips
  macroPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 14,
    gap: 2,
  },
  macroPillValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  macroPillLabel: {
    fontSize: 11,
    fontWeight: '500',
    opacity: 0.8,
  },
  // Legacy fields (kept for edit mode)
  foodMacroItem: {
    alignItems: 'center',
  },
  foodMacroValue: {
    ...typography.body,
    fontWeight: '600',
  },
  foodMacroLabel: {
    ...typography.caption,
  },
  foodMacroDivider: {
    width: 1,
    height: 30,
  },

  // Edit macros
  editMacrosGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  editMacroItem: {
    flex: 1,
    minWidth: 70,
    alignItems: 'center',
    gap: 4,
  },
  editMacroLabel: {
    ...typography.caption,
    color: staticColors.textMuted,
    fontWeight: typography.weights.semibold,
  },
  editMacroInput: {
    ...typography.body,
    color: staticColors.textPrimary,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: staticColors.border,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    width: '100%',
    fontWeight: typography.weights.semibold,
  },
  doneEditButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  doneEditText: {
    ...typography.bodySmall,
    color: staticColors.primary,
    fontWeight: typography.weights.semibold,
  },
  editActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  aiGenerateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: staticColors.primary + '15',
    borderRadius: 20,
  },
  aiGenerateText: {
    ...typography.bodySmall,
    color: staticColors.primary,
    fontWeight: typography.weights.bold,
  },
  appendingOverlay: {
    marginTop: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appendingText: {
    ...typography.body,
    color: staticColors.textSecondary,
    marginTop: spacing.sm,
  },

  // Add item
  addItemButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.base,
    borderRadius: spacing.cardRadius,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginTop: spacing.sm,
  },
  addItemText: {
    ...typography.body,
    fontWeight: typography.weights.semibold,
  },
  // Inline add options row
  addOptionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: spacing.cardRadius,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  addOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    ...shadows.sm,
  },
  addOptionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  addOptionClose: {
    padding: 8,
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    padding: spacing.screenHorizontal,
    paddingBottom: spacing.base,
    ...shadows.lg,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  totalLabel: {
    ...typography.body,
  },
  totalValue: {
    ...typography.heading3,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 56,
    borderRadius: 999,
  },
  saveButtonText: {
    ...typography.subtitle,
  },
});

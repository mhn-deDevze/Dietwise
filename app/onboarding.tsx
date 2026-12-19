import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Image,
} from 'react-native';
import { Text, TextInput } from '../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme, typography, spacing, shadows } from '../src/theme';
import { useStore } from '../src/store/useStore';
import { calculateGoals, FitnessGoal, calculateAgeFromDOB } from '../src/utils/calories';
import { lbsToKg } from '../src/utils/units';
import { sanitizeNumberString, sanitizeDOB } from '../src/utils/sanitize';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TOTAL_STEPS = 5;

type Gender = 'male' | 'female';
type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

const HEALTH_CONDITIONS: { id: string; label: string; emoji: React.ReactNode }[] = [
  { id: 'diabetes', label: 'Diabetes', emoji: <Image source={require('../assets/Diabetes.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
  { id: 'hypertension', label: 'High Blood Pressure', emoji: <Image source={require('../assets/high blood pressure.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
  { id: 'celiac', label: 'Celiac / Gluten Free', emoji: <Image source={require('../assets/Gluten Free.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
  { id: 'lactose_intolerant', label: 'Lactose Intolerant', emoji: <Image source={require('../assets/lactose intolerant.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
  { id: 'vegan', label: 'Vegan / Vegetarian', emoji: <Image source={require('../assets/vegan.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
  { id: 'nut_allergy', label: 'Nut Allergy', emoji: <Image source={require('../assets/nut allergy.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
];

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors: c } = useTheme();
  const setOnboardingSeen = useStore((s) => s.setOnboardingSeen);
  const updateProfile = useStore((s) => s.updateProfile);

  const [step, setStep] = useState(0);

  // Step 1: Goal
  const [goal, setGoal] = useState<FitnessGoal | null>(null);

  // Step 2: Gender & Basic
  const [gender, setGender] = useState<Gender | null>(null);

  // Step 3: Body stats
  const [dob, setDob] = useState('');
  
  const handleDobChange = (text: string) => {
    let numeric = text.replace(/[^0-9]/g, '');
    if (numeric.length > 8) numeric = numeric.substring(0, 8);
    let formatted = numeric;
    if (numeric.length >= 5) {
      formatted = `${numeric.substring(0, 4)}-${numeric.substring(4, 6)}${numeric.length >= 7 ? '-' + numeric.substring(6, 8) : ''}`;
    }
    setDob(formatted);
  };
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');

  // Step 4: Activity level
  const [activity, setActivity] = useState<ActivityLevel | null>(null);

  // Step 5: Health & Diet
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const toggleCondition = (id: string) => {
    setMedicalConditions(prev => 
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const canProceed = (): boolean => {
    switch (step) {
      case 0: return goal !== null;
      case 1: return gender !== null;
      case 2: return dob.length === 10 && weight.trim() !== '' && height.trim() !== '';
      case 3: return activity !== null;
      case 4: return true; // Optional step
      default: return false;
    }
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS - 1) {
      setStep(step + 1);
    } else {
      handleFinish();
    }
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };

  const handleSkip = () => {
    setOnboardingSeen();
    router.replace('/login');
  };

  const handleFinish = async () => {
    const safeDob = sanitizeDOB(dob);
    const ageNum = calculateAgeFromDOB(safeDob ?? undefined);
    const g = gender || 'male';
    const aLevel = activity || 'moderate';
    const fGoal = goal || 'maintain';
    const units = useStore.getState().profile.units;
    const isImperial = units === 'imperial';

    const safeWeight = sanitizeNumberString(weight);
    let weightKg = parseFloat(safeWeight) || 70;

    const safeHeight = sanitizeNumberString(height);
    let heightCm = parseFloat(safeHeight) || 170;

    if (isImperial) {
      weightKg = lbsToKg(weightKg);
      heightCm = Math.round(heightCm * 2.54); // inches → cm
    }

    // Clamp to safe ranges
    weightKg = Math.max(20, Math.min(300, weightKg));
    heightCm = Math.max(50, Math.min(300, heightCm));

    const result = calculateGoals(g, weightKg, heightCm, ageNum, aLevel, fGoal);

    updateProfile({
      gender: g,
      dob: safeDob || undefined,
      weight: weightKg,
      height: heightCm,
      activityLevel: aLevel,
      fitnessGoal: fGoal,
      dailyCalorieGoal: result.dailyCalories,
      proteinGoal: result.proteinGoal,
      carbsGoal: result.carbsGoal,
      fatGoal: result.fatGoal,
      isOnboarded: true,
      medicalConditions: medicalConditions,
    });

    const computedWater = Math.round((weightKg * 33) / 50) * 50;
    useStore.getState().setWaterGoal(Math.max(computedWater, 1500));

    const store = useStore.getState();
    store.setOnboardingSeen();
    await store.syncProfileToDb();

    router.replace('/(tabs)');
  };

  // ─── Dynamic Styles (theme-aware) ──────────────────────
  const s = useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    backBtn: {
      width: 60,
      height: 40,
      justifyContent: 'center',
    },
    skipText: {
      fontSize: 15,
      fontWeight: '600',
      color: c.textMuted,
      textAlign: 'right',
    },
    progressTrack: {
      flex: 1,
      height: 6,
      backgroundColor: c.surfaceElevated,
      borderRadius: 3,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: c.primary,
      borderRadius: 3,
    },
    scrollContent: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing['2xl'],
      paddingBottom: 120,
    },

    // Typography
    stepHeadline: {
      fontSize: 28,
      fontWeight: '800',
      color: c.textPrimary,
      letterSpacing: -0.5,
      marginBottom: 8,
    },
    stepSub: {
      fontSize: 16,
      color: c.textSecondary,
      lineHeight: 22,
      marginBottom: 32,
    },
    stepContent: {
      flex: 1,
    },

    // Form Inputs
    formRow: {
      flexDirection: 'row',
      gap: spacing.lg,
      marginBottom: spacing.xl,
    },
    formGroup: {
      marginBottom: spacing.xl,
    },
    inputLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: c.textPrimary,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 60,
    },
    textInput: {
      flex: 1,
      fontSize: 20,
      fontWeight: '700',
      color: c.textPrimary,
    },
    inputSuffix: {
      fontSize: 16,
      fontWeight: '600',
      color: c.textMuted,
    },

    // Lists & Choices
    verticalList: {
      gap: 16,
    },
    choiceCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderWidth: 2,
      borderColor: 'transparent',
      borderRadius: 20,
      padding: 16,
      gap: 16,
      ...shadows.sm,
    },
    choiceCardSelected: {
      borderColor: c.primary,
      backgroundColor: c.primary + '08',
      boxShadow: 'none',
    },
    choiceIconBox: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emojiLarge: { fontSize: 24 },
    emojiMedium: { fontSize: 32 },
    choiceTextCol: {
      flex: 1,
    },
    choiceTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: c.textPrimary,
      marginBottom: 2,
    },
    choiceSubtitle: {
      fontSize: 14,
      color: c.textSecondary,
    },

    // Grid options (Gender)
    grid2Col: {
      flexDirection: 'row',
      gap: 16,
    },
    squareCard: {
      flex: 1,
      aspectRatio: 1.1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surface,
      borderWidth: 2,
      borderColor: 'transparent',
      borderRadius: 24,
      ...shadows.sm,
      gap: 12,
    },
    squareCardSelected: {
      borderColor: c.primary,
      backgroundColor: c.primary + '08',
      boxShadow: 'none',
    },
    emojiGiant: {
      fontSize: 48,
    },
    squareCardTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: c.textSecondary,
    },

    // Radios
    radioCircle: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: c.textMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioCircleSelected: {
      borderColor: c.primary,
    },
    radioInner: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: c.textMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxSelected: {
      borderColor: c.primary,
      backgroundColor: c.primary,
    },

    // Pills (Health)
    pillWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    healthPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: c.surface,
      borderRadius: 100,
      borderWidth: 1,
      borderColor: c.border,
      gap: 8,
    },
    healthPillSelected: {
      backgroundColor: c.primary + '15',
      borderColor: c.primary,
    },
    healthPillEmoji: {
      fontSize: 18,
    },
    healthPillLabel: {
      fontSize: 15,
      fontWeight: '600',
      color: c.textSecondary,
    },
    noneBtn: {
      alignItems: 'center',
      marginTop: 32,
      padding: 16,
    },
    noneBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: c.textMuted,
      textDecorationLine: 'underline',
    },

    // Bottom action
    bottomSection: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      padding: spacing.xl,
      paddingBottom: 40,
      backgroundColor: c.background,
    },
    primaryBtn: {
      backgroundColor: c.textPrimary,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disclaimer: {
      flexDirection: 'row',
      gap: 10,
      marginTop: spacing.lg,
      padding: 14,
      borderRadius: 16,
      backgroundColor: c.surfaceLight,
    },
    disclaimerText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 19,
      color: c.textSecondary,
    },
    primaryBtnDisabled: {
      backgroundColor: c.surfaceLight,
    },
    primaryBtnTextDisabled: {
      color: c.textMuted,
    },
    primaryBtnText: {
      fontSize: 18,
      fontWeight: '700',
      color: c.background,
    },
  }), [c]);

  // ─── Step 1: Goal ─────────────────────────────────────
  const goalOptions: { key: FitnessGoal; title: string; subtitle: string; emoji: React.ReactNode; color: string }[] = [
    { key: 'lose', title: 'Lose Weight', subtitle: 'Burn fat & lean down', emoji: <Image source={require('../assets/loseWeight.png')} style={{width: 40, height: 40, resizeMode: 'contain'}} />, color: '#FF7A45' },
    { key: 'maintain', title: 'Maintain Weight', subtitle: 'Stay healthy & fit', emoji: <Image source={require('../assets/maintainWeight.png')} style={{width: 40, height: 40, resizeMode: 'contain'}} />, color: '#34C759' },
    { key: 'gain', title: 'Gain Muscle', subtitle: 'Build strength & mass', emoji: <Image source={require('../assets/gainMuscle.png')} style={{width: 40, height: 40, resizeMode: 'contain'}} />, color: '#007AFF' },
  ];

  const renderGoalStep = () => (
    <View style={s.stepContent}>
      <Text style={s.stepHeadline}>What brings you to Dietwise?</Text>
      <Text style={s.stepSub}>We'll personalize your plan based on your primary goal.</Text>
      
      <View style={s.verticalList}>
        {goalOptions.map((opt) => {
          const isSelected = goal === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[s.choiceCard, isSelected && { borderColor: opt.color, backgroundColor: opt.color + '0C', boxShadow: 'none' }]}
              onPress={() => setGoal(opt.key)}
              activeOpacity={0.7}
            >
              <View style={[s.choiceIconBox, { backgroundColor: opt.color + '15' }]}>
                <Text style={s.emojiLarge}>{opt.emoji}</Text>
              </View>
              <View style={s.choiceTextCol}>
                <Text style={[s.choiceTitle, isSelected && { color: opt.color }]}>{opt.title}</Text>
                <Text style={s.choiceSubtitle}>{opt.subtitle}</Text>
              </View>
              <View style={[s.radioCircle, isSelected && { borderColor: opt.color }]}>
                {isSelected && <View style={[s.radioInner, { backgroundColor: opt.color }]} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  // ─── Step 2: Gender ──────────────────────────────────
  const renderGenderStep = () => (
    <View style={s.stepContent}>
      <Text style={s.stepHeadline}>How do you identify?</Text>
      <Text style={s.stepSub}>This helps us calculate your basal metabolic rate accurately.</Text>
      
      <View style={s.grid2Col}>
        {(['male', 'female'] as Gender[]).map((g) => {
          const isSelected = gender === g;
          return (
            <TouchableOpacity
              key={g}
              style={[s.squareCard, isSelected && s.squareCardSelected]}
              onPress={() => setGender(g)}
              activeOpacity={0.7}
            >
              <Image source={g === 'male' ? require('../assets/male.png') : require('../assets/female.png')} style={{width: 80, height: 80, resizeMode: 'contain'}} />
              <Text style={[s.squareCardTitle, isSelected && { color: c.primary }]}>
                {g === 'male' ? 'Male' : 'Female'}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  );

  // ─── Step 3: Body Stats ──────────────────────────────
  const renderBodyStep = () => {
    const units = useStore.getState().profile.units;
    const isImperial = units === 'imperial';
    
    return (
      <View style={s.stepContent}>
        <Text style={s.stepHeadline}>Let's get your vitals.</Text>
        <Text style={s.stepSub}>Just a few numbers to build your unique nutrition profile.</Text>

        <View style={s.formGroup}>
          <Text style={s.inputLabel}>Date of Birth</Text>
          <View style={s.inputWrapper}>
            <TextInput
              style={s.textInput}
              value={dob}
              onChangeText={handleDobChange}
              keyboardType="number-pad"
              placeholder="YYYY-MM-DD"
              placeholderTextColor={c.textMuted}
              maxLength={10}
            />
          </View>
        </View>

        <View style={s.formRow}>
          <View style={[s.formGroup, { flex: 1 }]}>
            <Text style={s.inputLabel}>Weight</Text>
            <View style={s.inputWrapper}>
              <TextInput
                style={s.textInput}
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
                placeholder={isImperial ? "150" : "70"}
                placeholderTextColor={c.textMuted}
                maxLength={5}
              />
              <Text style={s.inputSuffix}>{isImperial ? 'lbs' : 'kg'}</Text>
            </View>
          </View>
          <View style={[s.formGroup, { flex: 1 }]}>
            <Text style={s.inputLabel}>Height</Text>
            <View style={s.inputWrapper}>
              <TextInput
                style={s.textInput}
                value={height}
                onChangeText={setHeight}
                keyboardType="decimal-pad"
                placeholder={isImperial ? "67" : "170"}
                placeholderTextColor={c.textMuted}
                maxLength={5}
              />
              <Text style={s.inputSuffix}>{isImperial ? 'in' : 'cm'}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // ─── Step 4: Activity ────────────────────────────────
  const activityList: { key: ActivityLevel; title: string; sub: string; emoji: React.ReactNode }[] = [
    { key: 'sedentary', title: 'Not very active', sub: 'Mostly sitting (e.g. desk job)', emoji: <Image source={require('../assets/not very active.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
    { key: 'light', title: 'Lightly active', sub: 'Light exercise 1-3 days/week', emoji: <Image source={require('../assets/lightly active.png')} style={{width: 44, height: 44, resizeMode: 'contain', transform: [{scale: 1.3}]}} /> },
    { key: 'moderate', title: 'Moderately active', sub: 'Moderate exercise 3-5 days/week', emoji: <Image source={require('../assets/moderatly active.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
    { key: 'active', title: 'Very active', sub: 'Hard exercise 6-7 days/week', emoji: <Image source={require('../assets/very active.png')} style={{width: 44, height: 44, resizeMode: 'contain'}} /> },
  ];

  const renderActivityStep = () => (
    <View style={s.stepContent}>
      <Text style={s.stepHeadline}>What's your baseline activity?</Text>
      <Text style={s.stepSub}>Don't count the workouts you plan to do, just your normal day-to-day.</Text>
      
      <View style={s.verticalList}>
        {activityList.map((opt) => {
          const isSelected = activity === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[s.choiceCard, isSelected && s.choiceCardSelected]}
              onPress={() => setActivity(opt.key)}
              activeOpacity={0.7}
            >
              {opt.emoji}
              <View style={s.choiceTextCol}>
                <Text style={[s.choiceTitle, isSelected && { color: c.primary }]}>{opt.title}</Text>
                <Text style={s.choiceSubtitle}>{opt.sub}</Text>
              </View>
              <View style={[s.radioCircle, isSelected && s.radioCircleSelected]}>
                {isSelected && <View style={[s.radioInner, { backgroundColor: c.primary }]} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  // ─── Step 5: Health & Dietary Restrictions ────────────
  const renderHealthStep = () => (
    <View style={s.stepContent}>
      <Text style={s.stepHeadline}>Any dietary conditions?</Text>
      <Text style={s.stepSub}>Select any that apply. Our AI will automatically warn you if a scanned food triggers your restrictions.</Text>
      
      <View style={s.verticalList}>
        {HEALTH_CONDITIONS.map((cond) => {
          const isSelected = medicalConditions.includes(cond.id);
          return (
            <TouchableOpacity
              key={cond.id}
              style={[s.choiceCard, isSelected && s.choiceCardSelected]}
              onPress={() => toggleCondition(cond.id)}
              activeOpacity={0.7}
            >
              <View style={[s.choiceIconBox, { backgroundColor: c.surfaceElevated }]}>
                {cond.emoji}
              </View>
              <View style={s.choiceTextCol}>
                <Text style={[s.choiceTitle, isSelected && { color: c.primary }]}>{cond.label}</Text>
              </View>
              <View style={[s.checkbox, isSelected && s.checkboxSelected]}>
                {isSelected && <Ionicons name="checkmark" size={16} color={c.background} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      <TouchableOpacity
        style={s.noneBtn}
        onPress={() => setMedicalConditions([])}
      >
        <Text style={s.noneBtnText}>Clear All / None apply</Text>
      </TouchableOpacity>
      <View style={s.disclaimer}>
        <Ionicons name="medkit-outline" size={18} color={c.textSecondary} />
        <Text style={s.disclaimerText}>
          Dietwise gives general nutrition estimates, not medical advice. If you have a health condition, are pregnant, or take medication, check your diet and calorie target with your doctor.
        </Text>
      </View>
    </View>
  );

  const steps = [renderGoalStep, renderGenderStep, renderBodyStep, renderActivityStep, renderHealthStep];

  return (
    <SafeAreaView style={s.container}>
      {/* Top Nav */}
      <View style={s.header}>
        {step > 0 ? (
          <TouchableOpacity onPress={handleBack} style={s.backBtn}>
            <Ionicons name="chevron-back" size={28} color={c.textPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={s.backBtn} />
        )}
        <View style={s.progressTrack}>
           <View style={[s.progressFill, { width: `${((step + 1) / TOTAL_STEPS) * 100}%` }]} />
        </View>
        <TouchableOpacity onPress={handleSkip} style={s.backBtn}>
          <Text style={s.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {steps[step]()}
      </ScrollView>

      {/* Floating Action Button */}
      <View style={s.bottomSection}>
        <TouchableOpacity
          style={[s.primaryBtn, !canProceed() && s.primaryBtnDisabled]}
          onPress={handleNext}
          disabled={!canProceed()}
          activeOpacity={0.8}
        >
          <Text style={[s.primaryBtnText, !canProceed() && s.primaryBtnTextDisabled]}>
            {step === TOTAL_STEPS - 1 ? "Finish & Build Plan" : "Continue"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

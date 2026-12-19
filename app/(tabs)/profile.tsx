import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Modal,
  Platform,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
} from 'react-native';
import { Text, TextInput } from '../../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { typography, spacing, shadows, useTheme, brand, fonts } from '../../src/theme';
import { Sage } from '../../src/components/Sage';
import { useStore } from '../../src/store/useStore';
import { changeLanguage } from '../../src/i18n';
import { logOut } from '../../src/services/auth';
import { deleteAccountOnServer } from '../../src/services/db';
import { clearOutbox } from '../../src/services/outbox';
import { getPrivacyPolicyUrl, getTermsOfServiceUrl, SUPPORT_EMAIL } from '../../src/config/legal';
import { logoutRevenueCat } from '../../src/services/revenuecat';
import DeleteAccountSheet from '../../src/components/DeleteAccountSheet';
import { calculateGoals, calculateAgeFromDOB } from '../../src/utils/calories';
import { formatWeight, formatHeight, kgToLbs, lbsToKg, weightUnit } from '../../src/utils/units';
import { sanitizeNumberString, sanitizeDOB } from '../../src/utils/sanitize';
import { scheduleReminders, cancelAllReminders } from '../../src/utils/notifications';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

interface PickerOption {
  key: string;
  label: string;
  subtitle?: string;
  icon?: string;
  color?: string;
  emoji?: React.ReactNode;
}

function normalizeMealTime(input: string): string | null {
  const t = input.trim();
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

const HEALTH_CONDITIONS: { id: string; label: string; emoji: React.ReactNode }[] = [
  { id: 'diabetes', label: 'Diabetes', emoji: <Image source={require('../../assets/Diabetes.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
  { id: 'hypertension', label: 'High Blood Pressure', emoji: <Image source={require('../../assets/high blood pressure.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
  { id: 'celiac', label: 'Celiac / Gluten Free', emoji: <Image source={require('../../assets/Gluten Free.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
  { id: 'lactose_intolerant', label: 'Lactose Intolerant', emoji: <Image source={require('../../assets/lactose intolerant.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
  { id: 'vegan', label: 'Vegan / Vegetarian', emoji: <Image source={require('../../assets/vegan.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
  { id: 'nut_allergy', label: 'Nut Allergy', emoji: <Image source={require('../../assets/nut allergy.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
];

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profile = useStore((s) => s.profile);
  const updateProfile = useStore((s) => s.updateProfile);
  const syncProfileToDb = useStore((s) => s.syncProfileToDb);
  const todaysMeals = useStore((s) => s.todaysMeals);
  const dailySummaries = useStore((s) => s.dailySummaries);
  const weightHistory = useStore((s) => s.weightHistory);
  const waterHistory = useStore((s) => s.waterHistory);
  const waterIntake = useStore((s) => s.waterIntake);
  const waterDate = useStore((s) => s.waterDate);
  const fastingHistory = useStore((s) => s.fastingHistory);
  const { colors: c } = useTheme();

  const [inputModal, setInputModal] = useState({
    visible: false, title: '', subtitle: '', value: '', keyboardType: 'decimal-pad' as any,
    onSave: (_val: string) => {},
    onReset: undefined as (() => void) | undefined,
  });

  const [pickerModal, setPickerModal] = useState<{
    visible: boolean; title: string; options: PickerOption[];
    selected: string; onSelect: (key: string) => void;
  }>({ visible: false, title: '', options: [], selected: '', onSelect: () => {} });

  const [multiSelectModal, setMultiSelectModal] = useState<{
    visible: boolean; title: string; options: PickerOption[];
    selectedKeys: string[]; onSave: (keys: string[]) => void;
  }>({ visible: false, title: '', options: [], selectedKeys: [], onSave: () => {} });

  const showInputModal = (title: string, subtitle: string, defaultVal: string, onSave: (val: string) => void, keyboardType: any = 'decimal-pad', onReset?: () => void) =>
    setInputModal({ visible: true, title, subtitle, value: defaultVal, keyboardType, onSave, onReset });

  const showPickerModal = (title: string, options: PickerOption[], selected: string, onSelect: (key: string) => void) =>
    setPickerModal({ visible: true, title, options, selected, onSelect });

  const showMultiSelectModal = (title: string, options: PickerOption[], selectedKeys: string[], onSave: (keys: string[]) => void) =>
    setMultiSelectModal({ visible: true, title, options, selectedKeys, onSave });

  // ─── Handlers ─────────────────────────

  const handleLogout = async () => {
    try { 
      await logOut(); 
      useStore.getState().clearStore();
      router.replace('/welcome'); 
    } catch (e) { 
      console.error(e); 
    }
  };

  const [deleteSheetVisible, setDeleteSheetVisible] = useState(false);

  const handleDeleteAccount = async () => {
    try {
      await deleteAccountOnServer();
      await clearOutbox();
    } catch {
      throw new Error('Could not delete your account. Check your connection and try again.');
    }
    // The account no longer exists on the server; clear everything on this device.
    await logoutRevenueCat().catch(() => {});
    await logOut().catch(() => {});
    await cancelAllReminders().catch(() => {});
    useStore.getState().clearStore();
    setDeleteSheetVisible(false);
    router.replace('/welcome');
  };

  const handleExportHistory = () => {
    if (!profile.isPremium) {
      router.push('/paywall');
      return;
    }

    showPickerModal(t('profile.exportOptions', { defaultValue: 'Export Options' }), [
      { key: 'share', label: t('profile.shareCsv', { defaultValue: 'Share CSV' }), icon: 'share-outline' },
      { key: 'save', label: t('profile.saveToDevice', { defaultValue: 'Save to Device' }), icon: 'download-outline' },
    ], '', (key) => {
      executeExport(key as 'share' | 'save');
    });
  };

  const generateCsv = () => {
    const NL = '\n';
    let csv = '';

    // ── Section 1: Meal / Calorie Log ──────────────────
    csv += '=== MEAL LOG ===' + NL;
    csv += 'Date,Time,Meal Type,Food Item,Calories,Protein(g),Carbs(g),Fat(g)' + NL;

    const formatMealRow = (dateStr: string, meal: any, food: any) => {
      const time = new Date(meal.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      // Patch CSV Injection (Formula Injection) & fix raw interior quotes
      let safeName = String(food.name || 'Unknown Item').replace(/"/g, '""');
      if (/^[=@+-]/.test(safeName)) {
        safeName = "'" + safeName;
      }
      return `${dateStr},${time},${meal.type},"${safeName}",${food.calories},${food.protein},${food.carbs},${food.fat}` + NL;
    };

    todaysMeals.forEach(meal => {
      meal.foods.forEach(food => {
        csv += formatMealRow('Today', meal, food);
      });
    });
    dailySummaries.forEach(day => {
      day.meals.forEach(meal => {
        meal.foods.forEach(food => {
          csv += formatMealRow(day.date, meal, food);
        });
      });
    });

    // ── Section 2: Weight History ──────────────────────
    csv += NL + '=== WEIGHT HISTORY ===' + NL;
    csv += 'Date,Weight(kg)' + NL;
    const sortedWeight = [...weightHistory].sort((a, b) => a.date.localeCompare(b.date));
    sortedWeight.forEach(entry => {
      csv += `${entry.date},${entry.weight}` + NL;
    });

    // ── Section 3: Water History ───────────────────────
    csv += NL + '=== WATER HISTORY ===' + NL;
    csv += 'Date,Intake(ml),Goal(ml),Percentage' + NL;
    const sortedWater = [...waterHistory].sort((a, b) => a.date.localeCompare(b.date));
    sortedWater.forEach(entry => {
      const pct = entry.goal > 0 ? Math.round((entry.intake / entry.goal) * 100) : 0;
      csv += `${entry.date},${entry.intake},${entry.goal},${pct}%` + NL;
    });
    // Include today's live water data
    if (waterIntake > 0) {
      const todayGoal = profile.waterGoal || 2500;
      const pct = todayGoal > 0 ? Math.round((waterIntake / todayGoal) * 100) : 0;
      csv += `${waterDate} (today),${waterIntake},${todayGoal},${pct}%` + NL;
    }

    // ── Section 4: Fasting History ─────────────────────
    csv += NL + '=== FASTING HISTORY ===' + NL;
    csv += 'Date,Duration(hours),Goal(hours),Completed' + NL;
    const sortedFasting = [...fastingHistory].sort((a, b) => a.date.localeCompare(b.date));
    sortedFasting.forEach(entry => {
      const completed = entry.durationHours >= entry.goalHours ? 'Yes' : 'No';
      csv += `${entry.date},${entry.durationHours},${entry.goalHours},${completed}` + NL;
    });

    return csv;
  };

  const executeExport = async (action: 'share' | 'save') => {
    try {
      const csv = generateCsv();

      if (Platform.OS === 'web') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        if (action === 'share' && navigator.canShare) {
          const file = new File([blob], 'Dietwise_History.csv', { type: 'text/csv' });
          if (navigator.canShare({ files: [file] })) {
            try {
              await navigator.share({
                files: [file],
                title: 'Dietwise History',
                text: 'My nutrition history from Dietwise',
              });
              return;
            } catch (e) {
              console.log('Share canceled or failed', e);
              return;
            }
          }
        }
        
        // Fallback or explicit 'save' action on web: Download
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'Dietwise_History.csv');
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        if (action === 'save' && Platform.OS === 'android') {
          const permissions = await (FileSystem as any).StorageAccessFramework.requestDirectoryPermissionsAsync();
          if (permissions.granted) {
            const newUri = await (FileSystem as any).StorageAccessFramework.createFileAsync(permissions.directoryUri, 'Dietwise_History.csv', 'text/csv');
            await (FileSystem as any).writeAsStringAsync(newUri, csv, { encoding: 'utf8' });
            alert(t('profile.exportSuccess', { defaultValue: 'Export successful!' }));
          }
        } else {
          // Default iOS/Android Share or iOS Save (iOS Save goes through Share Sheet naturally)
          const documentDirectory = (FileSystem as any).documentDirectory;
          const filepath = `${documentDirectory}Dietwise_History.csv`;
          await (FileSystem as any).writeAsStringAsync(filepath, csv, { encoding: 'utf8' });
          
          const shareTitle = action === 'save' ? t('profile.saveToDevice', { defaultValue: 'Save to Device' }) : t('profile.shareCsv', { defaultValue: 'Share CSV' });
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(filepath, { dialogTitle: shareTitle, UTI: 'public.comma-separated-values-text' });
          } else {
            alert(t('profile.shareUnavailable', { defaultValue: 'Sharing is not available on this device' }));
          }
        }
      }
    } catch (e) {
      console.error(e);
      alert(t('profile.exportError', { defaultValue: 'Failed to export history' }));
    }
  };

  const handleEditName = () => {
    showInputModal(t('profile.name', { defaultValue: 'Name' }), t('profile.enterName', { defaultValue: 'Enter your name' }), profile.name || '', (val) => {
      // Prevent crazy payload sizes, and strip out non-printable control characters
      const cleanName = val.replace(/[\x00-\x1F\x7F-\x9F]/g, '').trim().substring(0, 50);
      if (cleanName.length > 0) {
        updateProfile({ name: cleanName });
        setTimeout(() => syncProfileToDb(), 100);
      }
    }, 'default');
  };

  const handleEditCalories = () => {
    showInputModal(t('profile.editGoal'), t('profile.enterCalories'), String(profile.dailyCalorieGoal), (val) => {
      const num = parseInt(sanitizeNumberString(val));
      // 1,200 to 7,000 kcal: below 1,200 needs medical supervision.
      if (num && (num < 1200 || num > 7000)) {
        Alert.alert(t('profile.editGoal'), 'Choose a goal between 1,200 and 7,000 kcal. For a lower target, please talk to your doctor.');
        return;
      }
      if (num) { 
        updateProfile({ dailyCalorieGoal: num, hasCustomGoal: true }); 
        recalculateGoals({ dailyCalorieGoal: num, hasCustomGoal: true });
        setTimeout(() => syncProfileToDb(), 100); 
      }
    }, 'decimal-pad', profile.hasCustomGoal ? () => {
      updateProfile({ hasCustomGoal: false });
      recalculateGoals({ hasCustomGoal: false });
    } : undefined);
  };

  const handleEditMacroGoals = () => {
    const pg = profile.proteinGoal ?? 150;
    const cg = profile.carbsGoal ?? 200;
    const fg = profile.fatGoal ?? 67;
    showInputModal(
      t('profile.proteinGoal', { defaultValue: 'Protein goal (g)' }),
      '10–400 g',
      String(pg),
      (val) => {
        const p = parseInt(sanitizeNumberString(val), 10);
        if (!p || p < 10 || p > 400) return;
        setTimeout(() => {
          showInputModal(
            t('profile.carbsGoal', { defaultValue: 'Carbs goal (g)' }),
            '20–800 g',
            String(cg),
            (val2) => {
              const cVal = parseInt(sanitizeNumberString(val2), 10);
              if (!cVal || cVal < 20 || cVal > 800) return;
              setTimeout(() => {
                showInputModal(
                  t('profile.fatGoal', { defaultValue: 'Fat goal (g)' }),
                  '5–200 g',
                  String(fg),
                  (val3) => {
                    const fVal = parseInt(sanitizeNumberString(val3), 10);
                    if (!fVal || fVal < 5 || fVal > 200) return;
                    updateProfile({ proteinGoal: p, carbsGoal: cVal, fatGoal: fVal });
                    setTimeout(() => syncProfileToDb(), 100);
                  },
                  'decimal-pad'
                );
              }, 0);
            },
            'decimal-pad'
          );
        }, 0);
      },
      'decimal-pad'
    );
  };

  const handleEditWeight = () => {
    const imp = profile.units === 'imperial';
    const dv = profile.weight ? String(imp ? kgToLbs(profile.weight) : profile.weight) : '';
    const u = weightUnit(profile.units);
    const r = imp ? '44–660 lbs' : '20–300 kg';
    showInputModal(t('profile.weight'), `${u} (${r})`, dv, (val) => {
      const num = parseFloat(sanitizeNumberString(val)); if (!num) return;
      const kg = imp ? lbsToKg(num) : num;
      if (kg >= 20 && kg <= 300) {
        // Log to weight history FIRST
        useStore.getState().logWeight(kg);
        updateProfile({ weight: kg });
        recalculateGoals({ weight: kg });
        // Auto-recalculate water goal from new weight
        const computedWater = Math.round((kg * 33) / 50) * 50;
        useStore.getState().setWaterGoal(Math.max(computedWater, 1500));
        setTimeout(() => syncProfileToDb(), 100);
      }
    });
  };

  const handleEditHeight = () => {
    const imp = profile.units === 'imperial';
    const dv = profile.height ? (imp ? String(Math.round(profile.height / 2.54)) : String(profile.height)) : '';
    const u = imp ? 'inches (20–96)' : 'cm (50–300)';
    showInputModal(t('profile.height'), u, dv, (val) => {
      const num = parseFloat(sanitizeNumberString(val)); if (!num) return;
      const cm = imp ? Math.round(num * 2.54) : num;
      if (cm >= 50 && cm <= 300) {
        updateProfile({ height: cm });
        recalculateGoals({ height: cm });
        setTimeout(() => syncProfileToDb(), 100);
      }
    });
  };

  const handleEditGender = () => {
    showPickerModal(t('profile.gender', { defaultValue: 'Gender' }), [
      { key: 'male', label: 'Male', emoji: <Image source={require('../../assets/male.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
      { key: 'female', label: 'Female', emoji: <Image source={require('../../assets/female.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} /> },
    ], profile.gender || 'male', (key) => {
      updateProfile({ gender: key as 'male' | 'female' });
      recalculateGoals({ gender: key });
    });
  };

  const handleEditDOB = () => {
    showInputModal('Date of Birth', 'YYYY-MM-DD', profile.dob || '', (val) => {
      const safeDob = sanitizeDOB(val);
      if (safeDob) {
        updateProfile({ dob: safeDob });
        recalculateGoals({ dob: safeDob });
        setTimeout(() => syncProfileToDb(), 100);
      } else {
        Alert.alert('Invalid Date', 'Please enter a valid date of birth in YYYY-MM-DD format (age must be between 5 and 120).');
      }
    });
  };

  const handleEditActivity = () => {
    showPickerModal(t('profile.activityLevel'), [
      { key: 'sedentary', label: t('profile.sedentary'), subtitle: t('onboarding.activity_sedentary_desc'), emoji: <Image source={require('../../assets/not very active.png')} style={{width: 28, height: 28, resizeMode: 'contain'}} /> },
      { key: 'light', label: t('profile.light'), subtitle: t('onboarding.activity_light_desc'), emoji: <Image source={require('../../assets/lightly active.png')} style={{width: 28, height: 28, resizeMode: 'contain', transform: [{scale: 1.3}]}} /> },
      { key: 'moderate', label: t('profile.moderate'), subtitle: t('onboarding.activity_moderate_desc'), emoji: <Image source={require('../../assets/moderatly active.png')} style={{width: 28, height: 28, resizeMode: 'contain'}} /> },
      { key: 'active', label: t('profile.active'), subtitle: t('onboarding.activity_active_desc'), emoji: <Image source={require('../../assets/very active.png')} style={{width: 28, height: 28, resizeMode: 'contain'}} /> },
    ], profile.activityLevel, (key) => { updateProfile({ activityLevel: key as any }); recalculateGoals({ activityLevel: key }); });
  };

  const handleEditRestrictions = () => {
    const options = HEALTH_CONDITIONS.map(c => ({
      key: c.id,
      label: c.label,
      icon: 'medical-outline',
      emoji: c.emoji
    }));
    showMultiSelectModal('Dietary Restrictions', options, profile.medicalConditions || [], (keys) => {
      updateProfile({ medicalConditions: keys });
      setTimeout(() => syncProfileToDb(), 100);
    });
  };

  const handleEditGoal = () => {
    showPickerModal(t('profile.fitnessGoal'), [
      { key: 'lose', label: t('profile.goalLose'), subtitle: t('onboarding.goal_lose_desc'), emoji: <Image source={require('../../assets/loseWeight.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} />, color: '#FF6B6B' },
      { key: 'maintain', label: t('profile.goalMaintain'), subtitle: t('onboarding.goal_maintain_desc'), emoji: <Image source={require('../../assets/maintainWeight.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} />, color: '#00D68F' },
      { key: 'gain', label: t('profile.goalGain'), subtitle: t('onboarding.goal_gain_desc'), emoji: <Image source={require('../../assets/gainMuscle.png')} style={{width: 24, height: 24, resizeMode: 'contain'}} />, color: '#6C5CE7' },
    ], profile.fitnessGoal, (key) => { updateProfile({ fitnessGoal: key as any }); recalculateGoals({ fitnessGoal: key }); });
  };

  const handleEditLanguage = () => {
    showPickerModal(t('profile.language'), [
      { key: 'en', label: 'English', icon: 'language' },
      { key: 'ur', label: 'اردو (Urdu)', icon: 'language' },
    ], i18n.language, async (key) => {
      await changeLanguage(key as 'en' | 'ur');
      updateProfile({ language: key as 'en' | 'ur' }); setTimeout(() => syncProfileToDb(), 100);
    });
  };

  const handleEditUnits = () => {
    showPickerModal(t('profile.units'), [
      { key: 'metric', label: t('profile.metric'), subtitle: 'kg, cm', icon: 'globe' },
      { key: 'imperial', label: t('profile.imperial'), subtitle: 'lbs, ft/in', icon: 'flag' },
    ], profile.units, (key) => {
      updateProfile({ units: key as 'metric' | 'imperial' }); setTimeout(() => syncProfileToDb(), 100);
    });
  };

  const handleToggleTheme = () => {
    showPickerModal(t('profile.theme', { defaultValue: 'Theme' }), [
      { key: 'light', label: 'Light', icon: 'sunny-outline' },
      { key: 'dark', label: 'Dark', icon: 'moon-outline' },
    ], profile.themeMode, (key) => {
      updateProfile({ themeMode: key as 'dark' | 'light' });
      setTimeout(() => syncProfileToDb(), 100);
    });
  };



  const waterGoal = profile.waterGoal || 2500;
  const handleEditWaterGoal = () => {
    showInputModal('💧 Water Goal', 'Daily water target in ml (500–5000)', String(waterGoal), (val) => {
      const num = parseInt(sanitizeNumberString(val));
      if (num && num >= 500 && num <= 5000) {
        useStore.getState().setWaterGoal(num);
        setTimeout(() => syncProfileToDb(), 100);
      }
    });
  };

  const handleLogWeight = () => {
    const imp = profile.units === 'imperial';
    const dv = profile.weight ? String(Math.round(imp ? kgToLbs(profile.weight) : profile.weight)) : '';
    const u = weightUnit(profile.units);
    showInputModal('⚖️ Log Today\'s Weight', `Enter current weight (${u})`, dv, (val) => {
      const num = parseFloat(sanitizeNumberString(val)); if (!num) return;
      const kg = imp ? lbsToKg(num) : num;
      if (kg >= 20 && kg <= 300) {
        useStore.getState().logWeight(kg);
        updateProfile({ weight: kg });
        recalculateGoals({ weight: kg });
        const computedWater = Math.round((kg * 33) / 50) * 50;
        useStore.getState().setWaterGoal(Math.max(computedWater, 1500));
        setTimeout(() => syncProfileToDb(), 200);
      }
    });
  };

  const reminders = useStore((s) => s.reminders);
  const updateReminders = useStore((s) => s.updateReminders);

  const handleMealRemindersRow = () => {
    if (!reminders.mealReminder) {
      const next = { ...reminders, mealReminder: true };
      updateReminders({ mealReminder: true });
      void scheduleReminders(next);
      return;
    }
    showPickerModal(
      t('profile.mealReminders', { defaultValue: 'Meal reminders' }),
      [
        { key: 'off', label: t('profile.turnOff', { defaultValue: 'Turn off' }), icon: 'notifications-off-outline' },
        { key: 'edit', label: t('profile.editMealTimes', { defaultValue: 'Edit reminder times' }), icon: 'time-outline' },
      ],
      '',
      (key) => {
        if (key === 'off') {
          const next = { ...reminders, mealReminder: false };
          updateReminders({ mealReminder: false });
          void scheduleReminders(next);
          return;
        }
        if (key !== 'edit') return;
        const mt = reminders.mealTimes;
        showInputModal(
          t('profile.breakfastTime', { defaultValue: 'Breakfast reminder' }),
          'HH:mm (24h)',
          mt[0] || '08:00',
          (v1) => {
            const a = normalizeMealTime(v1);
            if (!a) {
              Alert.alert(t('common.error', { defaultValue: 'Error' }), 'Use HH:mm (e.g. 08:00).');
              return;
            }
            setTimeout(() => {
              showInputModal(
                t('profile.lunchTime', { defaultValue: 'Lunch reminder' }),
                'HH:mm (24h)',
                mt[1] || '12:30',
                (v2) => {
                  const b = normalizeMealTime(v2);
                  if (!b) {
                    Alert.alert(t('common.error', { defaultValue: 'Error' }), 'Use HH:mm (e.g. 12:30).');
                    return;
                  }
                  setTimeout(() => {
                    showInputModal(
                      t('profile.dinnerTime', { defaultValue: 'Dinner reminder' }),
                      'HH:mm (24h)',
                      mt[2] || '19:00',
                      (v3) => {
                        const c = normalizeMealTime(v3);
                        if (!c) {
                          Alert.alert(t('common.error', { defaultValue: 'Error' }), 'Use HH:mm (e.g. 19:00).');
                          return;
                        }
                        const nextTimes = [a, b, c];
                        const next = { ...reminders, mealTimes: nextTimes, mealReminder: true };
                        updateReminders({ mealTimes: nextTimes });
                        void scheduleReminders(next);
                      },
                      'numbers-and-punctuation'
                    );
                  }, 0);
                },
                'numbers-and-punctuation'
              );
            }, 0);
          },
          'numbers-and-punctuation'
        );
      }
    );
  };

  const handleWaterRemindersRow = () => {
    if (!reminders.waterReminder) {
      const next = { ...reminders, waterReminder: true };
      updateReminders({ waterReminder: true });
      void scheduleReminders(next);
      return;
    }
    showPickerModal(
      t('profile.waterReminders', { defaultValue: 'Water reminders' }),
      [
        { key: 'off', label: t('profile.turnOff', { defaultValue: 'Turn off' }), icon: 'notifications-off-outline' },
        ...([1, 2, 3, 4, 6] as const).map((n) => ({
          key: String(n),
          label: n === 1 ? 'Every 1 hour' : `Every ${n} hours`,
          icon: 'water-outline' as const,
        })),
      ],
      String(reminders.waterInterval),
      (key) => {
        if (key === 'off') {
          const next = { ...reminders, waterReminder: false };
          updateReminders({ waterReminder: false });
          void scheduleReminders(next);
          return;
        }
        const n = parseInt(key, 10);
        if (!Number.isFinite(n) || n < 1) return;
        const next = { ...reminders, waterInterval: n, waterReminder: true };
        updateReminders({ waterInterval: n });
        void scheduleReminders(next);
      }
    );
  };

  const handleBuyFreeze = () => {
    router.push('/shop' as any);
  };

  const handleAiScansRow = () => {
    if (profile.isPremium) {
      router.push('/(tabs)/scan' as any);
    } else {
      router.push('/paywall' as any);
    }
  };

  const recalculateGoals = (overrides: Record<string, any> = {}) => {
    const p = { ...useStore.getState().profile, ...overrides };
    if (p.gender && p.weight && p.height) {
      const currentAge = calculateAgeFromDOB(p.dob);
      const r = calculateGoals(p.gender, p.weight, p.height, currentAge, p.activityLevel, p.fitnessGoal);
      
      if (p.hasCustomGoal) {
         // Keep custom calories (which may be newly overridden), but proportionally update macro goals
         const ratios = {
           lose:     { protein: 0.35, carbs: 0.35, fat: 0.30 },
           maintain: { protein: 0.30, carbs: 0.40, fat: 0.30 },
           gain:     { protein: 0.30, carbs: 0.45, fat: 0.25 },
         }[p.fitnessGoal || 'maintain'];
         
         const dailyCalories = p.dailyCalorieGoal;
         updateProfile({ 
            dailyCalorieGoal: dailyCalories,
            proteinGoal: Math.round((dailyCalories * ratios.protein) / 4),
            carbsGoal: Math.round((dailyCalories * ratios.carbs) / 4),
            fatGoal: Math.round((dailyCalories * ratios.fat) / 9),
            hasCustomGoal: true
         });
      } else {
         updateProfile({ dailyCalorieGoal: r.dailyCalories, proteinGoal: r.proteinGoal, carbsGoal: r.carbsGoal, fatGoal: r.fatGoal, hasCustomGoal: false });
      }
    }
    setTimeout(() => syncProfileToDb(), 100);
  };

  const goalLabels: Record<string, string> = { lose: t('profile.goalLose'), maintain: t('profile.goalMaintain'), gain: t('profile.goalGain') };
  const macroDisplay = (profile.proteinGoal && profile.carbsGoal && profile.fatGoal)
    ? `P: ${profile.proteinGoal}g · C: ${profile.carbsGoal}g · F: ${profile.fatGoal}g` : '—';

  const settingsGroups = [
    {
      title: t('profile.personalInfo'),
      items: [
        { icon: 'person-outline', label: t('profile.name', { defaultValue: 'Name' }), value: profile.name || t('profile.namePlaceholder', { defaultValue: 'User' }), onPress: handleEditName },
        { icon: 'male-female-outline', label: t('profile.gender', { defaultValue: 'Gender' }), value: profile.gender ? (profile.gender === 'male' ? 'Male' : 'Female') : '—', onPress: handleEditGender },
        { icon: 'calendar-outline', label: 'Date of Birth', value: profile.dob || '—', onPress: handleEditDOB },
        { icon: 'flame-outline', label: t('profile.dailyCalorieGoal'), value: `${profile.dailyCalorieGoal} ${t('home.kcal')}${profile.hasCustomGoal ? ` (${t('profile.custom', { defaultValue: 'Custom' })})` : ''}`, onPress: handleEditCalories },
        { icon: 'nutrition-outline', label: t('profile.macroGoals'), value: macroDisplay, onPress: handleEditMacroGoals },
        { icon: 'flag-outline', label: t('profile.fitnessGoal'), value: goalLabels[profile.fitnessGoal] || '—', onPress: handleEditGoal },
        { icon: 'body-outline', label: t('profile.weight'), value: profile.weight ? formatWeight(profile.weight, profile.units) : '—', onPress: handleEditWeight },
        { icon: 'resize-outline', label: t('profile.height'), value: profile.height ? formatHeight(profile.height, profile.units) : '—', onPress: handleEditHeight },
        { icon: 'walk-outline', label: t('profile.activityLevel'), value: t(`profile.${profile.activityLevel}`), onPress: handleEditActivity },
        { icon: 'medical-outline', label: 'Dietary Restrictions', value: profile.medicalConditions?.length ? `${profile.medicalConditions.length} selected` : 'None', onPress: handleEditRestrictions },
        { icon: 'water-outline', label: 'Water Goal', value: `${waterGoal} ml`, onPress: handleEditWaterGoal },
      ],
    },
    {
      title: t('profile.settings'),
      items: [
        { icon: 'language-outline', label: t('profile.language'), value: i18n.language === 'ur' ? 'اردو' : 'English', onPress: handleEditLanguage },
        { icon: 'speedometer-outline', label: t('profile.units'), value: t(`profile.${profile.units}`), onPress: handleEditUnits },
        { icon: profile.themeMode === 'dark' ? 'moon-outline' : 'sunny-outline', label: t('profile.theme', { defaultValue: 'Theme' }), value: profile.themeMode === 'dark' ? 'Dark' : 'Light', onPress: handleToggleTheme },
        { icon: 'download-outline' as const, label: t('profile.exportHistory', { defaultValue: 'Export Data' }), value: '', onPress: handleExportHistory },
      ],
    },
    {
      title: 'Tracking',
      items: [
        { icon: 'scale-outline' as const, label: 'Log Today\'s Weight', value: profile.weight ? formatWeight(profile.weight, profile.units) : '—', onPress: handleLogWeight },
        {
          icon: 'notifications-outline' as const,
          label: 'Meal Reminders',
          value: reminders.mealReminder
            ? reminders.mealTimes.slice(0, 3).join(' · ')
            : 'Off',
          onPress: handleMealRemindersRow,
        },
        {
          icon: 'water-outline' as const,
          label: 'Water Reminders',
          value: reminders.waterReminder ? `Every ${reminders.waterInterval}h` : 'Off',
          onPress: handleWaterRemindersRow,
        },
      ],
    },
    {
      title: 'Economy',
      items: [
        { icon: 'storefront-outline' as const, label: 'NutriCoin Shop', value: <><Image source={require('../../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} /> {profile.nutriCoins}</>, onPress: () => router.push('/shop' as any), accent: true },
        { icon: 'snow-outline' as const, label: 'Streak Freezes', value: `${profile.streakFreezes}/2 equipped`, onPress: handleBuyFreeze },
        { icon: 'scan-outline' as const, label: 'AI Scans', value: profile.isPremium ? 'Unlimited (PRO)' : <>3 <Image source={require('../../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} /> per scan</>, onPress: handleAiScansRow },
      ],
    },
    {
      title: t('profile.subscription'),
      items: [
        { icon: 'diamond-outline', label: profile.isPremium ? t('profile.premium') : t('profile.free'), value: profile.isPremium ? '' : t('profile.upgradeToPremium'), onPress: () => router.push('/paywall'), accent: true, premiumColor: '#A98BFF' },
      ],
    },
    {
      title: 'Legal & support',
      items: [
        { icon: 'shield-checkmark-outline' as const, label: 'Privacy Policy', value: '', onPress: () => void Linking.openURL(getPrivacyPolicyUrl()) },
        { icon: 'document-text-outline' as const, label: 'Terms of Service', value: '', onPress: () => void Linking.openURL(getTermsOfServiceUrl()) },
        { icon: 'mail-outline' as const, label: 'Contact support', value: '', onPress: () => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Dietwise%20support`) },
      ],
    },
  ];

  // ─── Dynamic styles ─────────────────────
  const ds = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scrollContent: { padding: spacing.screenHorizontal, paddingBottom: 100 },
    title: { fontFamily: fonts.display, fontSize: 30, letterSpacing: -0.5, color: c.textPrimary, marginBottom: spacing.xl },
    profileCard: { backgroundColor: brand.forest, borderRadius: 28, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.base, marginBottom: spacing.sectionGap },
    avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: brand.zest, alignItems: 'center', justifyContent: 'center' },
    proPill: { alignSelf: 'flex-start' as const, marginTop: 8, backgroundColor: brand.zest, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
    proPillText: { color: brand.forest, fontSize: 11, fontWeight: '800' as const, letterSpacing: 0.5 },
    profileName: { fontFamily: fonts.display, fontSize: 22, color: brand.oat },
    profileEmail: { fontSize: 14, color: brand.mist, marginTop: 2 },
    settingsGroup: { marginBottom: spacing.xl },
    groupTitle: { ...typography.label, color: c.textMuted, marginBottom: spacing.sm, marginLeft: 4 },
    groupCard: { backgroundColor: c.surface, borderRadius: 22, overflow: 'hidden' as const },
    settingsItem: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, paddingHorizontal: spacing.base, paddingVertical: spacing.md, minHeight: 52 },
    settingsItemBorder: { borderBottomWidth: 1, borderBottomColor: c.border },
    settingsItemLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.md, flex: 1 },
    settingsLabel: { ...typography.body, color: c.textPrimary },
    settingsLabelAccent: { color: c.primary, fontWeight: typography.weights.semibold },
    settingsItemRight: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.sm, flexShrink: 0 },
    settingsValue: { ...typography.bodySmall, color: c.textSecondary, maxWidth: 160 },
    logoutButton: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: spacing.sm, paddingVertical: spacing.base, marginTop: spacing.md },
    logoutText: { ...typography.body, color: c.error, fontWeight: typography.weights.semibold },
    deleteAccountButton: { alignItems: 'center' as const, paddingVertical: spacing.md, marginBottom: spacing.xl },
    deleteAccountText: { fontSize: 14, color: c.textMuted, textDecorationLine: 'underline' as const },
    modalKeyboardWrapper: { flex: 1 },
    modalOverlay: { flex: 1, width: '100%' as any, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center' as const, alignItems: 'center' as const },
    inputModalCard: { width: '90%' as any, maxWidth: 360, backgroundColor: c.surface, borderRadius: 28, padding: spacing.xl },
    modalTitle: { ...typography.heading2, color: c.textPrimary, marginBottom: 4, textAlign: 'center' as const },
    modalSubtitle: { ...typography.bodySmall, color: c.textMuted, marginBottom: spacing.lg, textAlign: 'center' as const },
    modalInput: { backgroundColor: c.background, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 24, fontWeight: '700' as const, color: c.textPrimary, borderWidth: 2, borderColor: c.primary + '40', marginBottom: spacing.lg, textAlign: 'center' as const },
    resetButton: { alignItems: 'center' as const, marginBottom: spacing.lg, paddingVertical: 4 },
    resetButtonText: { ...typography.bodySmall, color: c.primary, fontWeight: '600' as const },
    modalButtons: { flexDirection: 'row' as const, gap: spacing.md },
    modalBtnCancel: { flex: 1, backgroundColor: c.surfaceLight, paddingVertical: 14, borderRadius: 14, alignItems: 'center' as const },
    modalBtnCancelText: { ...typography.body, fontSize: 15, color: c.textSecondary, fontWeight: '600' as const },
    modalBtnSave: { flex: 1, backgroundColor: c.primary, paddingVertical: 14, borderRadius: 14, alignItems: 'center' as const },
    modalBtnSaveText: { ...typography.body, fontSize: 15, color: c.white, fontWeight: '600' as const },

    // Mini-Store / IAP UI
    iapScrollView: { marginTop: spacing.md, overflow: 'visible' as const },
    iapScrollContainer: { gap: spacing.sm, paddingHorizontal: 2 },
    iapCard: { backgroundColor: c.surfaceElevated, borderRadius: spacing.cardRadius, padding: spacing.md, width: 140, alignItems: 'center', borderWidth: 0 },
    iapCardPro: { backgroundColor: 'rgba(255,149,0,0.05)', borderColor: '#FF7A45' },
    iapBadge: { position: 'absolute', top: -10, backgroundColor: '#FF7A45', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
    iapBadgeText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
    iapTitle: { ...typography.bodySmall, color: c.textSecondary, marginBottom: 8, fontWeight: '700' as const },
    iapAmount: { fontSize: 22, fontWeight: '900' as const, color: c.textPrimary, marginVertical: 4 },
    iapPrice: { fontSize: 13, color: c.primary, fontWeight: '600' as const },

    // Bottom Sheet (Picker Modal)
    pickerSheet: { position: 'absolute' as const, bottom: 0, left: 0, right: 0, backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: spacing.screenHorizontal, paddingBottom: Platform.OS === 'ios' ? 40 : 24, paddingTop: spacing.sm, ...shadows.lg },
    sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.textMuted + '40', alignSelf: 'center' as const, marginBottom: spacing.lg },
    sheetTitle: { ...typography.heading2, color: c.textPrimary, marginBottom: spacing.lg },
    pickerOption: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.md, paddingVertical: 14, paddingHorizontal: spacing.base, borderRadius: 14, marginBottom: spacing.sm },
    pickerOptionSelected: { backgroundColor: c.primary + '10' },
    pickerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const },
    pickerInfo: { flex: 1 },
    pickerLabel: { ...typography.body, color: c.textPrimary, fontWeight: '600' as const },
    pickerSubtitle: { ...typography.caption, color: c.textMuted, marginTop: 2 },
    sheetCancelBtn: { marginTop: spacing.sm, paddingVertical: 14, alignItems: 'center' as const, backgroundColor: c.surfaceLight, borderRadius: 14 },
    sheetCancelText: { ...typography.body, color: c.textSecondary, fontWeight: '600' as const },
  }), [c]);

  return (
    <SafeAreaView style={ds.container} edges={['top']}>
      <ScrollView contentContainerStyle={ds.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={ds.title}>{t('profile.title')}</Text>

        <View style={ds.profileCard}>
          <View style={ds.avatar}>
            <Sage pose="wave" size={62} decorative />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={ds.profileName} numberOfLines={1}>{profile.name || 'User'}</Text>
            <Text style={ds.profileEmail} numberOfLines={1}>{profile.email || 'Set up your profile'}</Text>
            {profile.isPremium && (
              <View style={ds.proPill}>
                <Text style={ds.proPillText}>PREMIUM</Text>
              </View>
            )}
          </View>
        </View>

        {settingsGroups.map((group, gi) => (
          <View key={gi} style={ds.settingsGroup}>
            <Text style={ds.groupTitle}>{group.title}</Text>
            <View style={ds.groupCard}>
              {group.items.map((item, ii) => {
                const valueStr =
                  typeof item.value === 'string' || typeof item.value === 'number'
                    ? String(item.value)
                    : undefined;
                const a11yLabel = `${item.label}${valueStr != null && valueStr !== '' ? `, ${valueStr}` : ''}`;
                const rowStyle = [ds.settingsItem, ii < group.items.length - 1 && ds.settingsItemBorder];
                if (item.onPress) {
                  return (
                    <Pressable
                      key={ii}
                      style={({ pressed }) => [...rowStyle, pressed && { opacity: 0.85 }]}
                      onPress={item.onPress}
                      accessibilityRole="button"
                      accessibilityLabel={a11yLabel}
                    >
                      <View style={ds.settingsItemLeft}>
                        <Ionicons name={item.icon as any} size={20} color={(item as any).premiumColor || ((item as any).accent ? c.primary : c.textSecondary)} />
                        <Text style={[ds.settingsLabel, (item as any).premiumColor ? { color: (item as any).premiumColor, fontWeight: typography.weights.semibold } : ((item as any).accent && ds.settingsLabelAccent)]}>{item.label}</Text>
                      </View>
                      <View style={ds.settingsItemRight}>
                        <Text style={ds.settingsValue}>{item.value}</Text>
                        <View importantForAccessibility="no">
                          <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
                        </View>
                      </View>
                    </Pressable>
                  );
                }
                return (
                  <View key={ii} style={rowStyle} accessibilityRole="text" accessibilityLabel={a11yLabel}>
                    <View style={ds.settingsItemLeft}>
                      <Ionicons name={item.icon as any} size={20} color={(item as any).premiumColor || ((item as any).accent ? c.primary : c.textSecondary)} />
                      <Text style={[ds.settingsLabel, (item as any).premiumColor ? { color: (item as any).premiumColor, fontWeight: typography.weights.semibold } : ((item as any).accent && ds.settingsLabelAccent)]}>{item.label}</Text>
                    </View>
                    <View style={ds.settingsItemRight}>
                      <Text style={ds.settingsValue}>{item.value}</Text>
                    </View>
                  </View>
                );
              })}
            </View>


          </View>
        ))}

        <TouchableOpacity style={ds.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={c.error} />
          <Text style={ds.logoutText}>{t('profile.logout')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={ds.deleteAccountButton}
          onPress={() => setDeleteSheetVisible(true)}
          accessibilityRole="button"
        >
          <Text style={ds.deleteAccountText}>{t('profile.deleteAccount')}</Text>
        </TouchableOpacity>
      </ScrollView>

      <DeleteAccountSheet
        visible={deleteSheetVisible}
        isPremium={profile.isPremium}
        onCancel={() => setDeleteSheetVisible(false)}
        onConfirm={handleDeleteAccount}
      />

      {/* Number Input Modal */}
      <Modal visible={inputModal.visible} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ds.modalKeyboardWrapper}>
          <TouchableOpacity style={ds.modalOverlay} activeOpacity={1} onPress={() => setInputModal((m) => ({ ...m, visible: false }))}>
            <TouchableOpacity activeOpacity={1} style={ds.inputModalCard}>
              <Text style={ds.modalTitle}>{inputModal.title}</Text>
              <Text style={ds.modalSubtitle}>{inputModal.subtitle}</Text>
              <TextInput
                style={ds.modalInput}
                value={inputModal.value}
                onChangeText={(text) => setInputModal((m) => ({ ...m, value: text }))}
                keyboardType={inputModal.keyboardType}
                autoFocus selectTextOnFocus
                placeholderTextColor={c.textMuted}
              />
              {inputModal.onReset && (
                <TouchableOpacity style={ds.resetButton} onPress={() => { inputModal.onReset?.(); setInputModal((m) => ({ ...m, visible: false })); }}>
                  <Text style={ds.resetButtonText}>{t('profile.resetToRecommended', { defaultValue: 'Reset to Recommended' })}</Text>
                </TouchableOpacity>
              )}
              <View style={ds.modalButtons}>
                <TouchableOpacity style={ds.modalBtnCancel} onPress={() => setInputModal((m) => ({ ...m, visible: false }))}>
                  <Text style={ds.modalBtnCancelText}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={ds.modalBtnSave} onPress={() => { inputModal.onSave(inputModal.value); setInputModal((m) => ({ ...m, visible: false })); }}>
                  <Text style={ds.modalBtnSaveText}>{t('common.save')}</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      {/* Picker Modal (bottom sheet) */}
      <Modal visible={pickerModal.visible} transparent animationType="slide">
        <TouchableOpacity style={ds.modalOverlay} activeOpacity={1} onPress={() => setPickerModal((m) => ({ ...m, visible: false }))}>
          <TouchableOpacity activeOpacity={1} style={ds.pickerSheet}>
            <View style={ds.sheetHandle} />
            <Text style={ds.sheetTitle}>{pickerModal.title}</Text>
            {pickerModal.options.map((opt) => {
              const sel = pickerModal.selected === opt.key;
              const ic = opt.color || (sel ? c.primary : c.textMuted);
              return (
                <TouchableOpacity key={opt.key} style={[ds.pickerOption, sel && ds.pickerOptionSelected]}
                  onPress={() => { pickerModal.onSelect(opt.key); setPickerModal((m) => ({ ...m, visible: false })); }}>
                  {(opt.icon || opt.emoji) && (
                    <View style={[ds.pickerIcon, { backgroundColor: ic + '18' }]}>
                      {opt.emoji ? (
                         opt.emoji
                      ) : (
                         <Ionicons name={opt.icon as any} size={20} color={ic} />
                      )}
                    </View>
                  )}
                  <View style={ds.pickerInfo}>
                    <Text style={[ds.pickerLabel, sel && { color: opt.color || c.primary }]}>{opt.label}</Text>
                    {opt.subtitle && <Text style={ds.pickerSubtitle}>{opt.subtitle}</Text>}
                  </View>
                  {sel && <Ionicons name="checkmark-circle" size={22} color={opt.color || c.primary} />}
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity style={ds.sheetCancelBtn} onPress={() => setPickerModal((m) => ({ ...m, visible: false }))}>
              <Text style={ds.sheetCancelText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Multi-Select Modal */}
      <Modal visible={multiSelectModal.visible} transparent animationType="slide">
        <TouchableOpacity style={ds.modalOverlay} activeOpacity={1} onPress={() => setMultiSelectModal((m) => ({ ...m, visible: false }))}>
          <TouchableOpacity activeOpacity={1} style={ds.pickerSheet}>
            <View style={ds.sheetHandle} />
            <Text style={ds.sheetTitle}>{multiSelectModal.title}</Text>
            {multiSelectModal.options.map((opt) => {
              const sel = multiSelectModal.selectedKeys.includes(opt.key);
              const ic = opt.color || (sel ? c.primary : c.textMuted);
              return (
                <TouchableOpacity key={opt.key} style={[ds.pickerOption, sel && ds.pickerOptionSelected]}
                  onPress={() => {
                    setMultiSelectModal((m) => {
                      const newKeys = sel
                        ? m.selectedKeys.filter((k) => k !== opt.key)
                        : [...m.selectedKeys, opt.key];
                      return { ...m, selectedKeys: newKeys };
                    });
                  }}>
                  {opt.icon && (
                    <View style={[ds.pickerIcon, { backgroundColor: ic + '18' }]}>
                      {opt.emoji ? (
                         opt.emoji
                      ) : (
                         <Ionicons name={opt.icon as any} size={20} color={ic} />
                      )}
                    </View>
                  )}
                  <View style={ds.pickerInfo}>
                    <Text style={[ds.pickerLabel, sel && { color: opt.color || c.primary }]}>{opt.label}</Text>
                  </View>
                  {sel ? <Ionicons name="checkmark-circle" size={22} color={opt.color || c.primary} /> : <Ionicons name="ellipse-outline" size={22} color={c.textMuted + '80'} />}
                </TouchableOpacity>
              );
            })}
            <View style={ds.modalButtons}>
               <TouchableOpacity style={ds.modalBtnCancel} onPress={() => setMultiSelectModal((m) => ({ ...m, visible: false }))}>
                 <Text style={ds.modalBtnCancelText}>{t('common.cancel')}</Text>
               </TouchableOpacity>
               <TouchableOpacity style={ds.modalBtnSave} onPress={() => { multiSelectModal.onSave(multiSelectModal.selectedKeys); setMultiSelectModal((m) => ({ ...m, visible: false })); }}>
                 <Text style={ds.modalBtnSaveText}>{t('common.save')}</Text>
               </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

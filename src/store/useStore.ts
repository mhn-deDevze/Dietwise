import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  saveMeal as saveMealToDb,
  deleteMeal as deleteMealFromDb,
  getTodaysMeals,
  saveProfile as saveProfileToDb,
  getWeeklySummary,
  getProfileFull,
  purchaseStreakFreeze,
  clearMilestoneAlertOnServer,
  fetchHealthHistory,
  saveWaterLog,
  saveWeightLog,
  saveFastingLog,
  type ApiProfile,
} from '../services/db';
import { FitnessGoal } from '../utils/calories';
import { getLocalToday } from '../utils/date';

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

export interface FoodItem {
  id: string;
  name: string;
  nameUrdu?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  portion: string;
  imageUri?: string;
  warnings?: string[]; // AI generated dietary warnings
}

export interface Meal {
  id: string;
  type: MealType;
  foods: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  imageUri?: string;
  createdAt: string; // ISO string
}

export interface UserProfile {
  name: string;
  email: string;
  gender?: 'male' | 'female';
  dob?: string;
  weight?: number; // kg
  height?: number; // cm
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active';
  fitnessGoal: FitnessGoal;
  dailyCalorieGoal: number;
  proteinGoal: number;  // grams
  carbsGoal: number;    // grams
  fatGoal: number;      // grams
  units: 'metric' | 'imperial';
  language: 'en' | 'ur';
  themeMode: 'dark' | 'light';
  isPremium: boolean;
  isOnboarded?: boolean;
  hasCustomGoal?: boolean;
  medicalConditions: string[]; // Conditions for AI parsing (Diabetes, Vegan, etc.)
  waterGoal: number; // ml (default 2.5L daily target)
  fastingPlan: '12:12' | '14:10' | '16:8' | '18:6' | '20:4' | 'custom';
  nutriCoins: number;         // Universal virtual currency earned by all users
  streakFreezes: number;      // Inventory of freezes to protect streak (max 2)
  lastCoinGrantDate?: string; // Timestamp of last weekly coin grant
  streakTier: 'ember' | 'bronze' | 'silver' | 'gold' | 'diamond';
  /** Mirror of `reminders` for Firestore `updateProfile` sync */
  reminders?: ReminderSettings;
}

export interface DailyInsight {
  text: string | null;
  date: string | null;
  dismissed: boolean;
}

export interface FastingState {
  isFasting: boolean;
  startTime: string | null; // ISO Date String
  goalHours: number;        // e.g., 16
}

export interface FastingLogEntry {
  date: string;        // YYYY-MM-DD (day the fast ended)
  durationHours: number; // actual hours fasted
  goalHours: number;     // what the target was
}

export interface DailySummary {
  date: string; // YYYY-MM-DD
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  meals: Meal[];
  targetCalories?: number;
  targetProtein?: number;
  targetCarbs?: number;
  targetFat?: number;
}

export interface WeightEntry {
  date: string; // YYYY-MM-DD
  weight: number; // kg
}

export interface WaterHistoryEntry {
  date: string;   // YYYY-MM-DD
  intake: number; // ml consumed that day
  goal: number;   // ml goal for that day
}

export interface ReminderSettings {
  mealReminder: boolean;
  mealTimes: string[];       // ['08:00','12:30','19:00']
  waterReminder: boolean;
  waterInterval: number;     // hours between reminders
}

// â”€â”€â”€ Store â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface AppState {
  // Auth
  uid: string | null;
  isAuthenticated: boolean;
  hasSeenOnboarding: boolean;
  isAuthLoading: boolean;

  // User
  profile: UserProfile;

  // Gamification Alerts
  milestoneAlert: null | { tier: string, coins: number, freezes: number };

  // Today's data
  todaysMeals: Meal[];
  dailySummaries: DailySummary[];

  // AI scanning
  isScanning: boolean;
  scanResults: FoodItem[];
  scanConfidence: number;
  scanImageUri: string | null;
  dailyScansUsed: number;
  dailyScanDate: string; // YYYY-MM-DD

  // Water tracking
  waterIntake: number;     // ml consumed today
  waterDate: string;       // YYYY-MM-DD for auto-reset

  // Streak
  streakDays: number;
  lastLogDate: string;     // YYYY-MM-DD

  // Weight history
  weightHistory: WeightEntry[];

  // Water history
  waterHistory: WaterHistoryEntry[];

  // Recent / Favorites
  recentFoods: FoodItem[];
  favoriteFoods: FoodItem[];

  // Reminders
  reminders: ReminderSettings;

  // Actions
  setUid: (uid: string | null) => void;
  setAuthenticated: (val: boolean) => void;
  setOnboardingSeen: () => void;
  setAuthLoading: (val: boolean) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  syncProfileToDb: () => Promise<void>;
  addMeal: (meal: Meal) => Promise<void>;
  removeMeal: (mealId: string) => Promise<void>;
  setScanResults: (items: FoodItem[]) => void;
  setIsScanning: (val: boolean) => void;
  setScanConfidence: (val: number) => void;
  setScanImageUri: (uri: string | null) => void;
  clearScanResults: () => void;
  getTodayTotals: () => { calories: number; protein: number; carbs: number; fat: number };
  loadUserData: (uid?: string) => Promise<void>;
  setTodaysMeals: (meals: Meal[]) => void;
  canScan: () => boolean;
  incrementScanCount: () => void;
  setLanguage: (lang: 'en' | 'ur') => void;
  addNutriCoins: (amount: number) => void;
  spendNutriCoins: (amount: number) => boolean;
  consumeScan: () => boolean;
  buyStreakFreeze: () => Promise<boolean>;
  getStreakTierInfo: () => { tier: string; color: string; emoji: string; icon: any; nextTier: string; daysToNext: number; dailyRate: number; progress: number };
  getLogsByDate: (dateString: string) => Meal[];

  // Water
  addWater: (ml: number) => void;
  setWaterGoal: (ml: number) => void;

  // Streak
  updateStreak: () => void;

  // Weight
  logWeight: (weight: number) => void;
  removeWeightEntry: (date: string) => void;

  // Favorites / Recent
  toggleFavorite: (food: FoodItem) => void;
  addToRecent: (food: FoodItem) => void;

  // Reminders
  updateReminders: (updates: Partial<ReminderSettings>) => void;

  // Daily Insight
  dailyInsight: DailyInsight;
  setDailyInsight: (text: string) => void;
  dismissDailyInsight: () => void;

  // Fasting Tracker
  fastingState: FastingState;
  fastingHistory: FastingLogEntry[];
  startFast: (goalHours: number) => void;
  endFast: () => void;
  editFastStart: (timeMs: number) => void;

  // Milestone Alert
  clearMilestoneAlert: () => void;

  // Reset store
  clearStore: () => void;
}

function stripApiProfileForClient(p: ApiProfile): UserProfile {
  const raw = p as unknown as Record<string, unknown>;
  const { userId: _u, streakDays: _s, lastLogDate: _l, milestoneAlert: _m, version: _v, ...rest } = raw;
  return rest as unknown as UserProfile;
}

function applyApiProfileToState(
  get: () => AppState,
  set: (partial: Partial<AppState>) => void,
  serverProfile: ApiProfile
) {
  const merged = { ...get().profile, ...stripApiProfileForClient(serverProfile) };
  const nextReminders = merged.reminders ?? get().reminders;
  set({
    profile: merged,
    reminders: nextReminders,
    streakDays: serverProfile.streakDays ?? get().streakDays,
    lastLogDate: serverProfile.lastLogDate ?? get().lastLogDate,
    milestoneAlert: serverProfile.milestoneAlert ?? get().milestoneAlert,
  });
}

const defaultReminders: ReminderSettings = {
  mealReminder: false,
  mealTimes: ['08:00', '12:30', '19:00'],
  waterReminder: false,
  waterInterval: 2,
};

const defaultProfile: UserProfile = {
  name: '',
  email: '',
  activityLevel: 'moderate',
  fitnessGoal: 'maintain',
  dailyCalorieGoal: 2000,
  proteinGoal: 150,
  carbsGoal: 200,
  fatGoal: 67,
  units: 'metric',
  language: 'en',
  themeMode: 'light',
  isPremium: false,
  hasCustomGoal: false,
  medicalConditions: [],
  waterGoal: 2500,
  fastingPlan: '16:8',
  nutriCoins: 10,        // Welcome bonus
  streakFreezes: 0,
  streakTier: 'ember' as const,
  reminders: defaultReminders,
};

let activeLoadPromise: Promise<void> | null = null;
let activeLoadUid: string | null = null;

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
  // Initial state
  uid: null,
  isAuthenticated: false,
  hasSeenOnboarding: false,
  isAuthLoading: true,
  profile: defaultProfile,
  milestoneAlert: null,
  todaysMeals: [],
  dailySummaries: [],
  isScanning: false,
  scanResults: [],
  scanConfidence: 0,
  scanImageUri: null,
  dailyScansUsed: 0,
  dailyScanDate: getLocalToday(),
  waterIntake: 0,
  waterDate: getLocalToday(),
  streakDays: 0,
  lastLogDate: '',
  weightHistory: [],
  waterHistory: [],
  recentFoods: [],
  favoriteFoods: [],
  reminders: defaultReminders,
  dailyInsight: {
    text: null,
    date: null,
    dismissed: false,
  },
  fastingState: {
    isFasting: false,
    startTime: null,
    goalHours: 16,
  },
  fastingHistory: [],

  // Actions
  setUid: (uid) => set({ uid }),
  setAuthenticated: (val) => set({ isAuthenticated: val }),
  setOnboardingSeen: () => set({ hasSeenOnboarding: true }),
  setAuthLoading: (val) => set({ isAuthLoading: val }),

  clearStore: () => set({
    uid: null,
    isAuthenticated: false,
    profile: defaultProfile,
    todaysMeals: [],
    dailySummaries: [],
    isScanning: false,
    scanResults: [],
    scanConfidence: 0,
    scanImageUri: null,
    dailyScansUsed: 0,
    waterIntake: 0,
    streakDays: 0,
    lastLogDate: '',
    weightHistory: [],
    waterHistory: [],
    recentFoods: [],
    favoriteFoods: [],
    reminders: defaultReminders,
    dailyInsight: { text: null, date: null, dismissed: false },
    fastingState: { isFasting: false, startTime: null, goalHours: 16 },
    fastingHistory: [],
  }),

  updateProfile: (updates) => {
    const currentProfile = get().profile;
    set({ profile: { ...currentProfile, ...updates } });
  },

  syncProfileToDb: async () => {
    const { uid, profile, reminders } = get();
    if (uid) {
      try {
        const payload: UserProfile = {
          ...profile,
          reminders: profile.reminders ?? reminders,
        };
        const serverProfile = await saveProfileToDb(uid, payload);
        if (serverProfile) {
          applyApiProfileToState(get, set, serverProfile);
        }
      } catch (e) {
        console.error('Failed to sync profile:', e);
      }
    }
  },

  addMeal: async (meal) => {
    const uid = get().uid;
    if (!uid) return;
    try {
      const res = await saveMealToDb(uid, meal);
      const { todaysMeals } = get();
      set({ todaysMeals: [...todaysMeals, meal] });
      if (res.profile) {
        applyApiProfileToState(get, set, res.profile);
      }
    } catch (e) {
      console.error('Failed to save meal:', e);
      throw e;
    }
  },

  removeMeal: async (mealId) => {
    const uid = get().uid;
    if (!uid) return;
    try {
      await deleteMealFromDb(uid, mealId);
      const { todaysMeals } = get();
      set({ todaysMeals: todaysMeals.filter((m) => m.id !== mealId) });
    } catch (e) {
      console.error('Failed to delete meal:', e);
      throw e;
    }
  },

  setScanResults: (items) => set({ scanResults: items }),
  setIsScanning: (val) => set({ isScanning: val }),
  setScanConfidence: (val) => set({ scanConfidence: val }),
  setScanImageUri: (uri) => set({ scanImageUri: uri }),
  clearScanResults: () => set({ scanResults: [], scanConfidence: 0, scanImageUri: null }),

  setTodaysMeals: (meals) => set({ todaysMeals: meals }),

  getTodayTotals: () => {
    const meals = get().todaysMeals;
    return meals.reduce(
      (acc, meal) => ({
        calories: acc.calories + meal.totalCalories,
        protein: acc.protein + meal.totalProtein,
        carbs: acc.carbs + meal.totalCarbs,
        fat: acc.fat + meal.totalFat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  },

  getLogsByDate: (dateString: string) => {
    // This function would typically fetch from a dailySummaries or a more granular log
    // For now, it returns an empty array as there's no direct implementation for this in the store.
    // If dailySummaries contained meals, you could filter them.
    const { dailySummaries } = get();
    const summary = dailySummaries.find(s => s.date === dateString);
    return summary ? summary.meals : [];
  },

  /**
   * Load profile + today's meals + weekly summaries from API (requires valid session).
   */
  loadUserData: async (_uid?: string) => {
    const uid = _uid || get().uid;
    if (!uid) return;

    if (activeLoadPromise && activeLoadUid === uid) {
      return activeLoadPromise;
    }

    activeLoadUid = uid;
    activeLoadPromise = (async () => {
      const today = getLocalToday();

      try {
        const apiProfile = await getProfileFull(uid);
        if (apiProfile) {
          const currentProfile = get().profile;
          const merged = { ...currentProfile, ...stripApiProfileForClient(apiProfile) };
          if (merged.waterGoal && merged.waterGoal <= 20) {
            merged.waterGoal = merged.waterGoal * 250;
          }
          set({
            profile: merged,
            reminders: merged.reminders ?? get().reminders,
            streakDays: apiProfile.streakDays ?? get().streakDays,
            lastLogDate: apiProfile.lastLogDate ?? get().lastLogDate,
            milestoneAlert: apiProfile.milestoneAlert ?? null,
          });
        }
      } catch (error) {
        console.error('Profile sync failed:', error);
      }

      try {
        const meals = await getTodaysMeals(uid);
        set({ todaysMeals: meals });
      } catch (error) {
        console.error('Meal sync failed:', error);
      }

      try {
        const summaries = await getWeeklySummary(uid);
        set({ dailySummaries: summaries as any[] });
      } catch (error) {
        console.error('Weekly summary sync failed:', error);
      }

      try {
        const healthData = await fetchHealthHistory();
        const waterHistory = healthData.waterHistory.length > 0
          ? (healthData.waterHistory as WaterHistoryEntry[])
          : get().waterHistory;
        if (healthData.waterHistory.length > 0) set({ waterHistory });
        if (healthData.weightHistory.length > 0) set({ weightHistory: healthData.weightHistory as any[] });
        if (healthData.fastingHistory.length > 0) set({ fastingHistory: healthData.fastingHistory as any[] });

        const todayWater = waterHistory.find((e) => e.date === today);
        if (todayWater) {
          set({ waterIntake: todayWater.intake, waterDate: today });
        }
      } catch (error) {
        console.error('Health history sync failed:', error);
      }

      const dInsight = get().dailyInsight;
      if (dInsight.date !== today) {
        set({ dailyInsight: { text: null, date: null, dismissed: false } });
      }

      const { waterDate, waterIntake: prevWater, waterHistory: wh } = get();
      if (waterDate !== today) {
        const waterGoal = get().profile.waterGoal || 2500;
        if (prevWater > 0) {
          const filtered = wh.filter((e) => e.date !== waterDate);
          const archived = [...filtered, { date: waterDate, intake: prevWater, goal: waterGoal }].slice(-365);
          set({ waterIntake: 0, waterDate: today, waterHistory: archived });
        } else {
          set({ waterIntake: 0, waterDate: today });
        }
      }
    })();

    try {
      await activeLoadPromise;
    } finally {
      if (activeLoadUid === uid) {
        activeLoadPromise = null;
        activeLoadUid = null;
      }
    }
  },

   /**
    * Check if user can perform an AI scan
    * Premium: unlimited (no coin cost)
    * Free: needs 3 NutriCoins per scan
    */
   canScan: () => {
     const { profile } = get();
     if (profile.isPremium) return true;
     return profile.nutriCoins >= 3;
   },

  /**
   * Increment daily scan counter (auto-resets on new day)
   */
  incrementScanCount: () => {
    const today = getLocalToday();
    const { dailyScanDate, dailyScansUsed } = get();

    if (dailyScanDate !== today) {
      set({ dailyScansUsed: 1, dailyScanDate: today });
    } else {
      set({ dailyScansUsed: dailyScansUsed + 1 });
    }
  },

  setLanguage: (lang: 'en' | 'ur') => {
    set((state) => ({ profile: { ...state.profile, language: lang } }));
  },

  // â”€â”€ Water Tracking â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  addWater: (ml: number) => {
    const today = getLocalToday();
    const { waterDate, waterIntake, waterHistory } = get();
    if (waterDate !== today) {
      // New day â€” archive yesterday's total, then reset
      const waterGoal = get().profile.waterGoal || 2500;
      if (waterIntake > 0) {
        const filtered = waterHistory.filter(e => e.date !== waterDate);
        const archived = [...filtered, { date: waterDate, intake: waterIntake, goal: waterGoal }].slice(-365);
        set({ waterIntake: ml, waterDate: today, waterHistory: archived });
      } else {
        set({ waterIntake: ml, waterDate: today });
      }
    } else {
      set({ waterIntake: waterIntake + ml });
    }
    setTimeout(() => {
      const state = get();
      saveWaterLog(state.waterDate, state.waterIntake, state.profile.waterGoal || 2500).catch(console.error);
    }, 0);
  },

  setWaterGoal: (ml: number) => set((state) => ({ profile: { ...state.profile, waterGoal: ml } })),

  clearMilestoneAlert: () => {
    set({ milestoneAlert: null });
    if (get().uid) {
      void clearMilestoneAlertOnServer().catch(console.error);
    }
  },

  // â”€â”€ Streak Tracking â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // --- Update Streak ---
    updateStreak: () => {
      const { streakDays, lastLogDate, profile } = get();
      const today = getLocalToday();
      
      let nextState = { streakDays, lastLogDate, profile: { ...profile } };

      if (lastLogDate === today) {
        set(nextState);
        return; // Already logged today
      }

      if (!lastLogDate) {
        // First log ever
        nextState.streakDays = 1;
        nextState.lastLogDate = today;
      } else {
        const lastDate = new Date(lastLogDate);
        const currentDate = new Date(today);
        const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 1) {
          nextState.streakDays = streakDays + 1;
          nextState.lastLogDate = today;
        } else if (diffDays > 1) {
          if (nextState.profile.streakFreezes > 0) {
            nextState.profile.streakFreezes -= 1;
            nextState.streakDays = streakDays + 1;
            nextState.lastLogDate = today;
          } else {
            // Streak broken â€” reset to Ember
            nextState.streakDays = 1;
            nextState.lastLogDate = today;
          }
        }
      }

      // Calculate streak tier from days
      const sd = nextState.streakDays;
      if (sd >= 100) nextState.profile.streakTier = 'diamond';
      else if (sd >= 30) nextState.profile.streakTier = 'gold';
      else if (sd >= 14) nextState.profile.streakTier = 'silver';
      else if (sd >= 7) nextState.profile.streakTier = 'bronze';
      else nextState.profile.streakTier = 'ember';

      // Daily NutriCoin earning based on tier (ALL users earn, free & premium)
      if (nextState.streakDays > streakDays && nextState.lastLogDate === today) {
        // Daily coin rate scales with tier
        const dailyRate = sd >= 100 ? 4 : sd >= 30 ? 3 : sd >= 7 ? 2 : 1;
        nextState.profile.nutriCoins += dailyRate;

        // Milestone rewards
        if (sd === 7) {
          nextState.profile.nutriCoins += 5;
          (nextState as any).milestoneAlert = { tier: 'Bronze', coins: 5, freezes: 0 };
        } else if (sd === 14) {
          nextState.profile.nutriCoins += 10;
          (nextState as any).milestoneAlert = { tier: 'Silver', coins: 10, freezes: 0 };
        } else if (sd === 30) {
          nextState.profile.nutriCoins += 25;
          nextState.profile.streakFreezes = Math.min(nextState.profile.streakFreezes + 1, 2);
          (nextState as any).milestoneAlert = { tier: 'Gold', coins: 25, freezes: 1 };
        } else if (sd === 60) {
          nextState.profile.nutriCoins += 30;
          nextState.profile.streakFreezes = Math.min(nextState.profile.streakFreezes + 1, 2);
          (nextState as any).milestoneAlert = { tier: 'Gold', coins: 30, freezes: 1 };
        } else if (sd === 100) {
          nextState.profile.nutriCoins += 50;
          nextState.profile.streakFreezes = Math.min(nextState.profile.streakFreezes + 2, 2);
          (nextState as any).milestoneAlert = { tier: 'Diamond', coins: 50, freezes: 2 };
        } else if (sd === 365) {
          nextState.profile.nutriCoins += 100;
          nextState.profile.streakFreezes = 2;
          (nextState as any).milestoneAlert = { tier: 'Diamond', coins: 100, freezes: 2 };
        }
      }

      set(nextState as Partial<AppState>);
    },

    // --- Economy Methods ---
    addNutriCoins: (amount: number) => {
      set((state) => ({
        profile: { ...state.profile, nutriCoins: state.profile.nutriCoins + amount },
      }));
    },

    spendNutriCoins: (amount: number) => {
      const { profile } = get();
      if (profile.nutriCoins >= amount) {
        set((state) => ({
          profile: { ...state.profile, nutriCoins: state.profile.nutriCoins - amount },
        }));
        return true;
      }
      return false;
    },

    /** Deduct 3 NutriCoins for an AI scan. Premium users scan free. */
    consumeScan: () => {
      const { profile } = get();
      if (profile.isPremium) return true; // No cost for premium
      if (profile.nutriCoins >= 3) {
        set((state) => ({
          profile: { ...state.profile, nutriCoins: state.profile.nutriCoins - 3 },
        }));
        return true;
      }
      return false;
    },

    /** Buy a Streak Freeze for 15 NutriCoins (server-enforced). */
    buyStreakFreeze: async () => {
      try {
        const res = await purchaseStreakFreeze();
        set((state) => ({
          profile: {
            ...state.profile,
            nutriCoins: typeof res.nutriCoins === 'number' ? res.nutriCoins : state.profile.nutriCoins,
            streakFreezes: typeof res.streakFreezes === 'number' ? res.streakFreezes : state.profile.streakFreezes,
          },
        }));
        return true;
      } catch {
        return false;
      }
    },

    /** Get current streak tier info for UI rendering */
    getStreakTierInfo: () => {
      const { streakDays, profile } = get();
      const tier = profile.streakTier || 'ember';
      const tiers: Record<string, { color: string; emoji: string; icon: any; nextTier: string; threshold: number; nextThreshold: number; dailyRate: number }> = {
        ember: { color: '#FF7A45', emoji: 'ðŸ”¥', icon: require('../../assets/ember.png'), nextTier: 'Bronze', threshold: 0, nextThreshold: 7, dailyRate: 1 },
        bronze: { color: '#CD7F32', emoji: 'ðŸ¥‰', icon: require('../../assets/bronze-medal.png'), nextTier: 'Silver', threshold: 7, nextThreshold: 14, dailyRate: 2 },
        silver: { color: '#C0C0C0', emoji: 'ðŸ¥ˆ', icon: require('../../assets/silver-medal.png'), nextTier: 'Gold', threshold: 14, nextThreshold: 30, dailyRate: 2 },
        gold: { color: '#FFD700', emoji: 'ðŸ¥‡', icon: require('../../assets/gold-medal.png'), nextTier: 'Diamond', threshold: 30, nextThreshold: 100, dailyRate: 3 },
        diamond: { color: '#00D4FF', emoji: 'ðŸ’Ž', icon: require('../../assets/gemstone.png'), nextTier: 'Legend', threshold: 100, nextThreshold: 365, dailyRate: 4 },
      };
      const info = tiers[tier] || tiers.ember;
      const daysToNext = Math.max(0, info.nextThreshold - streakDays);
      const rangeTotal = info.nextThreshold - info.threshold;
      const rangeProgress = streakDays - info.threshold;
      const progress = rangeTotal > 0 ? Math.min(rangeProgress / rangeTotal, 1) : 1;
      return {
        tier: tier.charAt(0).toUpperCase() + tier.slice(1),
        color: info.color,
        emoji: info.emoji,
        icon: info.icon,
        nextTier: info.nextTier,
        daysToNext,
        dailyRate: info.dailyRate,
        progress,
      };
    },

  // â”€â”€ Weight Tracking â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  logWeight: (weight: number) => {
    const today = getLocalToday();
    const { weightHistory } = get();
    const filtered = weightHistory.filter((e) => e.date !== today);
    const updated = [...filtered, { date: today, weight }].sort(
      (a, b) => a.date.localeCompare(b.date)
    );
    set({ weightHistory: updated });
    saveWeightLog(today, weight).catch(e => console.error('Failed to sync weight:', e));
  },

  removeWeightEntry: (date: string) => {
    const { weightHistory } = get();
    set({ weightHistory: weightHistory.filter((e) => e.date !== date) });
  },

  // â”€â”€ Favorites / Recent â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  toggleFavorite: (food: FoodItem) => {
    const { favoriteFoods } = get();
    const exists = favoriteFoods.some((f) => f.id === food.id);
    if (exists) {
      set({ favoriteFoods: favoriteFoods.filter((f) => f.id !== food.id) });
    } else {
      set({ favoriteFoods: [food, ...favoriteFoods].slice(0, 50) });
    }
  },

  addToRecent: (food: FoodItem) => {
    const { recentFoods } = get();
    const filtered = recentFoods.filter((f) => f.name !== food.name);
    set({ recentFoods: [food, ...filtered].slice(0, 20) });
  },

  // â”€â”€ Reminders â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  updateReminders: (updates: Partial<ReminderSettings>) => {
    set((state) => {
      const next = { ...state.reminders, ...updates };
      return {
        reminders: next,
        profile: { ...state.profile, reminders: next },
      };
    });
    setTimeout(() => {
      void get().syncProfileToDb();
    }, 100);
  },

  setDailyInsight: (text: string) => {
    const today = getLocalToday();
    set({ dailyInsight: { text, date: today, dismissed: false } });
  },

  dismissDailyInsight: () => {
    set((state) => ({
      dailyInsight: { ...state.dailyInsight, dismissed: true },
    }));
  },

  // â”€â”€ Fasting Tracker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  startFast: (goalHours: number) => {
    const fastingPlanByHours: Record<number, UserProfile['fastingPlan']> = {
      12: '12:12',
      14: '14:10',
      16: '16:8',
      18: '18:6',
      20: '20:4',
    };
    const fastingPlan = fastingPlanByHours[goalHours] ?? 'custom';
    set((state) => ({
      fastingState: { isFasting: true, startTime: new Date().toISOString(), goalHours },
      profile: { ...state.profile, fastingPlan },
    }));
    setTimeout(() => {
      void get().syncProfileToDb();
    }, 100);
  },

  endFast: () => {
    const { fastingState, fastingHistory } = get();
    if (fastingState.isFasting && fastingState.startTime) {
      const elapsedMs = Date.now() - new Date(fastingState.startTime).getTime();
      const durationHours = Math.round((elapsedMs / (1000 * 60 * 60)) * 10) / 10; // 1 decimal
      const today = getLocalToday();
      // Replace entry for today if one exists, otherwise append
      const filtered = fastingHistory.filter(e => e.date !== today);
      const entry: FastingLogEntry = { date: today, durationHours, goalHours: fastingState.goalHours };
      set({
        fastingState: { ...fastingState, isFasting: false, startTime: null },
        fastingHistory: [...filtered, entry].slice(-365), // keep last 365 entries
      });
      saveFastingLog(today, durationHours, fastingState.goalHours).catch(e => console.error('Failed to sync fast:', e));
    } else {
      set((state) => ({ fastingState: { ...state.fastingState, isFasting: false, startTime: null } }));
    }
  },

  editFastStart: (timeMs: number) => {
    set((state) => ({ fastingState: { ...state.fastingState, startTime: new Date(timeMs).toISOString() } }));
  },
    }),
    {
      name: 'nutrisnap-local-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        // Keep these fields persistent locally
        hasSeenOnboarding: state.hasSeenOnboarding,
        waterIntake: state.waterIntake,
        waterDate: state.waterDate,
        streakDays: state.streakDays,
        lastLogDate: state.lastLogDate,
        weightHistory: state.weightHistory,
        waterHistory: state.waterHistory,
        recentFoods: state.recentFoods,
        favoriteFoods: state.favoriteFoods,
        reminders: state.reminders,
        dailyScansUsed: state.dailyScansUsed,
        dailyScanDate: state.dailyScanDate,
        dailyInsight: state.dailyInsight,
        fastingState: state.fastingState,
        fastingHistory: state.fastingHistory,
        profile: state.profile,
      }),
    }
  )
);


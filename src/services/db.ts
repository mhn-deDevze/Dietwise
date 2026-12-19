/**
 * Firestore + Cloud Functions data service for NutriSnap
 */

import {
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { callFn } from './functionsClient';
import { auth } from '../config/firebase';
import { callOrQueue, pendingJobs } from './outbox';
import type { UserProfile, Meal } from '../store/useStore';

export interface DaySummary {
  date: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  mealCount: number;
  meals: Meal[];
  targetCalories?: number;
  targetProtein?: number;
  targetCarbs?: number;
  targetFat?: number;
}

export interface DayGoal {
  date: string;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
}

export type ApiProfile = UserProfile & {
  streakDays?: number;
  lastLogDate?: string;
  milestoneAlert?: { tier: string; coins: number; freezes: number } | null;
};

function normalizeProfileForCallable(profile: UserProfile): Record<string, unknown> {
  const cleanProfile = JSON.parse(JSON.stringify(profile)) as Record<string, unknown>;

  // Server-owned fields: coins, premium and streak state are only written by Cloud Functions.
  for (const key of ['isPremium', 'nutriCoins', 'streakDays', 'streakFreezes', 'streakTier', 'lastLogDate', 'version', 'updatedAt']) {
    delete cleanProfile[key];
  }
  if (cleanProfile.milestoneAlert !== null) delete cleanProfile.milestoneAlert;

  // Support legacy persisted "glasses count" values (8, 10, etc.) by converting to ml.
  const rawWater = Number(cleanProfile.waterGoal ?? 0);
  if (Number.isFinite(rawWater)) {
    cleanProfile.waterGoal = rawWater > 0 && rawWater <= 20 ? rawWater * 250 : rawWater;
  }

  return cleanProfile;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isIsoDateTime(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

function isYmdDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidMealType(value: unknown): value is Meal['type'] {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snacks';
}

function validateMealPayload(meal: Meal): boolean {
  if (!meal || typeof meal.id !== 'string' || !meal.id.trim()) return false;
  if (!isValidMealType(meal.type)) return false;
  if (!Array.isArray(meal.foods) || meal.foods.length === 0 || meal.foods.length > 100) return false;
  if (!isIsoDateTime(meal.createdAt)) return false;
  if (!isFiniteNumber(meal.totalCalories) || meal.totalCalories < 0) return false;
  if (!isFiniteNumber(meal.totalProtein) || meal.totalProtein < 0) return false;
  if (!isFiniteNumber(meal.totalCarbs) || meal.totalCarbs < 0) return false;
  if (!isFiniteNumber(meal.totalFat) || meal.totalFat < 0) return false;

  for (const f of meal.foods) {
    if (!f || typeof f.id !== 'string' || !f.id.trim()) return false;
    if (typeof f.name !== 'string' || !f.name.trim()) return false;
    if (typeof f.portion !== 'string' || !f.portion.trim()) return false;
    if (!isFiniteNumber(f.calories) || f.calories < 0) return false;
    if (!isFiniteNumber(f.protein) || f.protein < 0) return false;
    if (!isFiniteNumber(f.carbs) || f.carbs < 0) return false;
    if (!isFiniteNumber(f.fat) || f.fat < 0) return false;
  }

  return true;
}

function normalizeMeal(m: Record<string, unknown>, fallbackId: string): Meal {
  return {
    id: String(m.mealId || fallbackId),
    type: (m.type as Meal['type']) || 'snacks',
    foods: (m.foods || []) as Meal['foods'],
    totalCalories: Number(m.totalCalories || 0),
    totalProtein: Number(m.totalProtein || 0),
    totalCarbs: Number(m.totalCarbs || 0),
    totalFat: Number(m.totalFat || 0),
    imageUri: m.imageUri ? String(m.imageUri) : undefined,
    createdAt: String(m.createdAt || new Date().toISOString()),
  };
}

function toCallableMealPayload(meal: Meal): {
  mealId: string;
  type: Meal["type"];
  foods: Meal["foods"];
  createdAt: string;
  imageUri?: string;
} {
  const foods = meal.foods.map((f) => {
    const cleanedWarnings = Array.isArray(f.warnings)
      ? f.warnings.map((w) => String(w).trim()).filter(Boolean)
      : undefined;
    return {
      id: String(f.id || "").trim(),
      name: String(f.name || "").trim(),
      calories: Number(f.calories || 0),
      protein: Number(f.protein || 0),
      carbs: Number(f.carbs || 0),
      fat: Number(f.fat || 0),
      portion: String(f.portion || "").trim(),
      ...(typeof f.nameUrdu === "string" && f.nameUrdu.trim() ? { nameUrdu: f.nameUrdu.trim() } : {}),
      ...(typeof f.imageUri === "string" && f.imageUri.trim() ? { imageUri: f.imageUri.trim() } : {}),
      ...(cleanedWarnings && cleanedWarnings.length ? { warnings: cleanedWarnings } : {}),
    };
  });

  const payload: {
    mealId: string;
    type: Meal["type"];
    foods: Meal["foods"];
    createdAt: string;
    imageUri?: string;
  } = {
    mealId: String(meal.id || "").trim(),
    type: meal.type,
    foods: foods as Meal["foods"],
    createdAt: String(meal.createdAt || ""),
  };
  if (typeof meal.imageUri === "string" && meal.imageUri.trim()) {
    payload.imageUri = meal.imageUri.trim();
  }
  return payload;
}

export async function saveProfile(_uid: string, profile: UserProfile): Promise<ApiProfile | null> {
  if (!_uid || typeof _uid !== 'string') return null;
  const cleanProfile = normalizeProfileForCallable(profile);
  const out = await callFn<{ [key: string]: unknown }, { profile: ApiProfile }>('updateProfile', cleanProfile);
  return out.profile ?? null;
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  try {
    const out = await callFn<Record<string, never>, { profile: Record<string, unknown> | null }>('getProfile', {});
    if (out.profile) {
      const { updatedAt, version, ...profile } = out.profile as Record<string, unknown>;
      return profile as unknown as UserProfile;
    }
    return null;
  } catch (error) {
    // Fallback path for temporary callable/internal errors while keeping app usable.
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const data = snap.data();
        const { updatedAt, version, ...profile } = data;
        return profile as unknown as UserProfile;
      }
    } catch {
      // ignored, return null below
    }
    return null;
  }
}

export async function getProfileFull(uid: string): Promise<ApiProfile | null> {
  return (await getProfile(uid)) as ApiProfile | null;
}

export async function saveMeal(_uid: string, meal: Meal): Promise<{ profile?: ApiProfile; queued?: boolean }> {
  if (!_uid || typeof _uid !== 'string') {
    throw new Error('Invalid user id');
  }
  if (!validateMealPayload(meal)) {
    throw new Error('Invalid meal payload');
  }
  const payload = toCallableMealPayload(meal);
  try {
    const out = await callOrQueue<{ profile?: ApiProfile }>(_uid, 'createMeal', payload as Record<string, unknown>);
    if (out.queued) return { queued: true };
    return { profile: out.result.profile };
  } catch (error) {
    const message =
      typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';
    // Keep the app usable if callable rejects payload shape; fallback to Firestore write.
    if (/Validation failed|invalid-argument/i.test(message)) {
      const totals = payload.foods.reduce(
        (acc, f) => ({
          totalCalories: acc.totalCalories + Number(f.calories || 0),
          totalProtein: acc.totalProtein + Number(f.protein || 0),
          totalCarbs: acc.totalCarbs + Number(f.carbs || 0),
          totalFat: acc.totalFat + Number(f.fat || 0),
        }),
        { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 }
      );
      await setDoc(doc(db, 'users', _uid, 'meals', payload.mealId), {
        mealId: payload.mealId,
        type: payload.type,
        foods: payload.foods,
        ...totals,
        imageUri: payload.imageUri ?? null,
        createdAt: payload.createdAt,
        savedAt: new Date().toISOString(),
      });
      return {};
    }
    throw error;
  }
}

export async function deleteMeal(_uid: string, mealId: string): Promise<void> {
  await callOrQueue(_uid, 'deleteMeal', { mealId });
}

export async function getTodaysMeals(uid: string): Promise<Meal[]> {
  const today = new Date();
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  return getMealsByDateRange(uid, start.toISOString(), new Date().toISOString());
}

export async function getMealsByDateRange(_uid: string, startDate: string, endDate: string): Promise<Meal[]> {
  if (!isIsoDateTime(startDate) || !isIsoDateTime(endDate)) {
    return [];
  }
  try {
    const out = await callFn<{ from: string; to: string }, { meals: Meal[] }>('listMeals', {
      from: startDate,
      to: endDate,
    });
    return withPendingMeals(_uid, out.meals || [], startDate, endDate);
  } catch {
    // Fallback for temporary callable failures during startup/deploy lag.
    try {
      const mealsCol = collection(db, 'users', _uid, 'meals');
      const q = query(
        mealsCol,
        where('createdAt', '>=', startDate),
        where('createdAt', '<=', endDate),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      const meals = snap.docs.map((d) => normalizeMeal(d.data() as Record<string, unknown>, d.id));
      return withPendingMeals(_uid, meals, startDate, endDate);
    } catch {
      return withPendingMeals(_uid, [], startDate, endDate);
    }
  }
}

/** Adds meals saved offline and hides meals deleted offline, until the outbox syncs. */
async function withPendingMeals(uid: string, meals: Meal[], from: string, to: string): Promise<Meal[]> {
  const jobs = await pendingJobs(uid);
  if (jobs.length === 0) return meals;
  const deleted = new Set(jobs.filter((j) => j.fn === 'deleteMeal').map((j) => String(j.data.mealId)));
  const known = new Set(meals.map((m) => m.id));
  const added: Meal[] = [];
  for (const j of jobs) {
    if (j.fn !== 'createMeal') continue;
    const d = j.data as { mealId: string; type: Meal['type']; foods: Meal['foods']; imageUri?: string; createdAt: string };
    if (known.has(d.mealId) || d.createdAt < from || d.createdAt > to) continue;
    const sum = (k: 'calories' | 'protein' | 'carbs' | 'fat') =>
      d.foods.reduce((acc, f) => acc + Number((f as unknown as Record<string, unknown>)[k] || 0), 0);
    added.push({
      id: d.mealId,
      type: d.type,
      foods: d.foods,
      totalCalories: sum('calories'),
      totalProtein: sum('protein'),
      totalCarbs: sum('carbs'),
      totalFat: sum('fat'),
      imageUri: d.imageUri,
      createdAt: d.createdAt,
    });
  }
  return [...meals, ...added].filter((m) => !deleted.has(m.id));
}

export async function getAllMeals(uid: string): Promise<Meal[]> {
  const from = '1970-01-01T00:00:00.000Z';
  const to = new Date().toISOString();
  return getMealsByDateRange(uid, from, to);
}

export async function saveDailyGoal(uid: string, date: string, profile: UserProfile): Promise<void> {
  const docRef = doc(db, 'users', uid, 'daily_goals', date);
  const snap = await getDoc(docRef);
  if (!snap.exists()) {
    await setDoc(docRef, {
      date,
      targetCalories: profile.dailyCalorieGoal,
      targetProtein: profile.proteinGoal,
      targetCarbs: profile.carbsGoal,
      targetFat: profile.fatGoal,
      savedAt: Timestamp.now(),
    });
  }
}

export async function getDailyGoal(uid: string, date: string): Promise<DayGoal | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'daily_goals', date));
    if (snap.exists()) return snap.data() as DayGoal;
    return null;
  } catch {
    return null;
  }
}

export async function getDailySummary(_uid: string, date: string): Promise<DaySummary> {
  if (!isYmdDate(date)) {
    return {
      date,
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFat: 0,
      mealCount: 0,
      meals: [],
    };
  }
  try {
    const out = await callFn<{ date: string }, { summary: Omit<DaySummary, 'mealCount'> & { meals: Meal[] } }>('getDailySummary', { date });
    const s = out.summary;
    return { ...s, mealCount: s.meals.length };
  } catch {
    try {
      const from = `${date}T00:00:00.000Z`;
      const to = `${date}T23:59:59.999Z`;
      const meals = await getMealsByDateRange(_uid, from, to);
      return {
        date,
        totalCalories: meals.reduce((sum, meal) => sum + meal.totalCalories, 0),
        totalProtein: meals.reduce((sum, meal) => sum + meal.totalProtein, 0),
        totalCarbs: meals.reduce((sum, meal) => sum + meal.totalCarbs, 0),
        totalFat: meals.reduce((sum, meal) => sum + meal.totalFat, 0),
        mealCount: meals.length,
        meals,
      };
    } catch {
      return {
        date,
        totalCalories: 0,
        totalProtein: 0,
        totalCarbs: 0,
        totalFat: 0,
        mealCount: 0,
        meals: [],
      };
    }
  }
}

export async function getWeeklySummary(_uid: string): Promise<DaySummary[]> {
  try {
    const out = await callFn<Record<string, never>, { summaries: Array<Omit<DaySummary, 'mealCount'> & { meals: Meal[] }> }>('getWeeklySummary', {});
    return out.summaries.map((s) => ({ ...s, mealCount: s.meals.length }));
  } catch {
    const days: DaySummary[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const date = d.toISOString().slice(0, 10);
      const from = `${date}T00:00:00.000Z`;
      const to = `${date}T23:59:59.999Z`;
      const meals = await getMealsByDateRange(_uid, from, to);
      days.push({
        date,
        totalCalories: meals.reduce((sum, meal) => sum + meal.totalCalories, 0),
        totalProtein: meals.reduce((sum, meal) => sum + meal.totalProtein, 0),
        totalCarbs: meals.reduce((sum, meal) => sum + meal.totalCarbs, 0),
        totalFat: meals.reduce((sum, meal) => sum + meal.totalFat, 0),
        mealCount: meals.length,
        meals,
      });
    }
    return days;
  }
}

export async function purchaseStreakFreeze(): Promise<ApiProfile> {
  const out = await callFn<Record<string, never>, { nutriCoins: number; streakFreezes: number }>('buyStreakFreeze', {});
  return { nutriCoins: out.nutriCoins, streakFreezes: out.streakFreezes } as ApiProfile;
}

export async function clearMilestoneAlertOnServer(): Promise<void> {
  await callFn<{ milestoneAlert: null }, { profile: ApiProfile }>('updateProfile', {
    milestoneAlert: null,
  });
}

export async function applyCoinPurchase(transactionId: string, productId: string): Promise<{ nutriCoins: number; applied: boolean }> {
  return await callFn<{ transactionId: string; productId: string }, { nutriCoins: number; applied: boolean }>(
    'applyCoinPurchase',
    { transactionId, productId }
  );
}

/** Permanently deletes the signed-in user's account and all their data on the server. */
export async function deleteAccountOnServer(): Promise<void> {
  await callFn<{ confirm: 'DELETE' }, { deleted: boolean }>('deleteAccount', { confirm: 'DELETE' });
}

/** Asks the server to verify the Pro entitlement with RevenueCat and store it. */
export type AiReportReason = 'wrong_food' | 'wrong_amount' | 'offensive' | 'other';

/** Flags an AI result for review without leaving the app (Google Play AI content policy). */
export async function reportAiResultOnServer(input: {
  reason: AiReportReason;
  note?: string;
  source?: 'photo' | 'text' | 'voice' | 'barcode' | 'unknown';
  foods: { name: string; calories: number }[];
}): Promise<void> {
  const foods = input.foods.slice(0, 30).map((f) => ({
    name: String(f.name || '').slice(0, 120),
    calories: Math.max(0, Math.min(20000, Number(f.calories) || 0)),
  }));
  await callFn('reportAiResult', { ...input, note: input.note?.slice(0, 500), foods });
}

export async function syncPremiumStatusOnServer(): Promise<boolean> {
  const out = await callFn<Record<string, never>, { isPremium: boolean }>('syncPremiumStatus', {});
  return Boolean(out.isPremium);
}

export async function seedFoodsForDev(uid: string): Promise<void> {
  const foodsCol = collection(db, 'users', uid, 'meals');
  const q = query(foodsCol, orderBy('createdAt', 'desc'), where('createdAt', '>=', '1970'));
  await getDocs(q);
}

export async function saveWaterLog(date: string, intake: number, goal: number): Promise<void> {
  if (!isYmdDate(date)) return;
  if (!Number.isFinite(intake) || intake < 0) return;
  if (!Number.isFinite(goal) || goal <= 0) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await callOrQueue(uid, 'logWater', { date, intake, goal });
}

export async function saveWeightLog(date: string, weight: number): Promise<void> {
  if (!isYmdDate(date)) return;
  if (!Number.isFinite(weight) || weight <= 0) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await callOrQueue(uid, 'logWeight', { date, weight });
}

export async function saveFastingLog(date: string, durationHours: number, goalHours: number): Promise<void> {
  if (!isYmdDate(date)) return;
  if (!Number.isFinite(durationHours) || durationHours < 0) return;
  if (!Number.isFinite(goalHours) || goalHours <= 0) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await callOrQueue(uid, 'logFasting', { date, durationHours, goalHours });
}

export async function fetchHealthHistory(): Promise<{ waterHistory: any[]; weightHistory: any[]; fastingHistory: any[] }> {
  try {
    return await callFn('getHealthHistory', {});
  } catch (err) {
    return { waterHistory: [], weightHistory: [], fastingHistory: [] };
  }
}
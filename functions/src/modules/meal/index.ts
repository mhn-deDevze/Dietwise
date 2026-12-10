import { onCall, HttpsError } from "firebase-functions/v2/https";
import { firestore } from "../../common/firebase";
import { requireAuthUid } from "../../common/auth";
import { parseBody } from "../../common/validation";
import { enforceRateLimit } from "../../common/rateLimit";
import { z } from "zod";

const foodSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  calories: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  portion: z.string().min(1),
  nameUrdu: z.string().optional(),
  imageUri: z.string().optional(),
  warnings: z.array(z.string()).optional(),
});

const createMealSchema = z.object({
  mealId: z.string().min(1),
  type: z.enum(["breakfast", "lunch", "dinner", "snacks"]),
  foods: z.array(foodSchema).min(1).max(100),
  imageUri: z.string().optional(),
  createdAt: z.string().min(10),
});
const deleteMealSchema = z.object({ mealId: z.string().min(1) });
const listSchema = z.object({ from: z.string().min(10), to: z.string().min(10) });
const daySchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

function mealRef(uid: string, mealId: string) { return firestore.doc(`users/${uid}/meals/${mealId}`); }
function mealsCol(uid: string) { return firestore.collection(`users/${uid}/meals`); }
function userRef(uid: string) { return firestore.doc(`users/${uid}`); }

function sumTotals(foods: Array<{ calories: number; protein: number; carbs: number; fat: number }>) {
  return foods.reduce((acc, f) => ({
    totalCalories: acc.totalCalories + f.calories,
    totalProtein: acc.totalProtein + f.protein,
    totalCarbs: acc.totalCarbs + f.carbs,
    totalFat: acc.totalFat + f.fat,
  }), { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 });
}

const MAX_FREEZES = 2;

function tierFromDays(days: number): "ember" | "bronze" | "silver" | "gold" | "diamond" {
  if (days >= 100) return "diamond";
  if (days >= 30) return "gold";
  if (days >= 14) return "silver";
  if (days >= 7) return "bronze";
  return "ember";
}

function dailyRate(days: number): number {
  if (days >= 100) return 4;
  if (days >= 30) return 3;
  if (days >= 7) return 2;
  return 1;
}

function milestone(days: number): { tier: string; coins: number; freezes: number } | null {
  if (days === 7) return { tier: "Bronze", coins: 5, freezes: 0 };
  if (days === 14) return { tier: "Silver", coins: 10, freezes: 0 };
  if (days === 30) return { tier: "Gold", coins: 25, freezes: 1 };
  if (days === 60) return { tier: "Gold", coins: 30, freezes: 1 };
  if (days === 100) return { tier: "Diamond", coins: 50, freezes: 2 };
  if (days === 365) return { tier: "Diamond", coins: 100, freezes: 2 };
  return null;
}

function applyMealStreakPatch(profile: Record<string, unknown>) {
  const today = new Date().toISOString().slice(0, 10);
  const lastLogDate = String(profile.lastLogDate || "");
  let streakDays = Number(profile.streakDays || 0);
  let streakFreezes = Number(profile.streakFreezes || 0);
  let nutriCoins = Number(profile.nutriCoins || 0);

  if (lastLogDate === today) {
    return {
      lastLogDate,
      streakDays,
      streakFreezes,
      streakTier: String(profile.streakTier || "ember"),
      nutriCoins,
      milestoneAlert: null as { tier: string; coins: number; freezes: number } | null,
    };
  }

  if (!lastLogDate) streakDays = 1;
  else {
    const last = new Date(`${lastLogDate}T12:00:00.000Z`);
    const cur = new Date(`${today}T12:00:00.000Z`);
    const diffDays = Math.round(Math.abs(cur.getTime() - last.getTime()) / 86400000);
    if (diffDays === 1) streakDays += 1;
    else if (diffDays > 1) {
      if (streakFreezes > 0) {
        streakFreezes -= 1;
        streakDays += 1;
      } else {
        streakDays = 1;
      }
    }
  }

  const streakTier = tierFromDays(streakDays);
  nutriCoins += dailyRate(streakDays);

  let milestoneAlert: { tier: string; coins: number; freezes: number } | null = null;
  const m = milestone(streakDays);
  if (m) {
    nutriCoins += m.coins;
    streakFreezes = Math.min(MAX_FREEZES, streakFreezes + m.freezes);
    milestoneAlert = m;
  }

  return {
    lastLogDate: today,
    streakDays,
    streakFreezes,
    streakTier,
    nutriCoins,
    milestoneAlert,
  };
}

export const createMeal = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::meal`);
  const body = parseBody(createMealSchema, req.data);
  const totals = sumTotals(body.foods);

  const ref = mealRef(uid, body.mealId);
  const existing = await ref.get();
  if (existing.exists) throw new HttpsError("already-exists", "Meal id already exists");

  await ref.set({ mealId: body.mealId, type: body.type, foods: body.foods, ...totals, imageUri: body.imageUri || null, createdAt: body.createdAt, savedAt: new Date().toISOString() });

  const pRef = userRef(uid);
  const pSnap = await pRef.get();
  const p = (pSnap.data() || {}) as Record<string, unknown>;
  const streak = applyMealStreakPatch(p);
  await pRef.set({ ...p, ...streak, updatedAt: new Date().toISOString() }, { merge: true });

  return { meal: { id: body.mealId, type: body.type, foods: body.foods, ...totals, imageUri: body.imageUri, createdAt: body.createdAt }, profile: { ...p, ...streak } };
});

export const deleteMeal = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::meal`);
  const body = parseBody(deleteMealSchema, req.data);
  const ref = mealRef(uid, body.mealId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Meal not found");
  await ref.delete();
  return { ok: true };
});

export const listMeals = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::meal`);
  const body = parseBody(listSchema, req.data);
  const snap = await mealsCol(uid).where("createdAt", ">=", body.from).where("createdAt", "<=", body.to).orderBy("createdAt", "desc").get();
  const meals = snap.docs.map((d) => {
    const m = d.data() as Record<string, unknown>;
    return { id: String(m.mealId), type: m.type, foods: m.foods, totalCalories: Number(m.totalCalories || 0), totalProtein: Number(m.totalProtein || 0), totalCarbs: Number(m.totalCarbs || 0), totalFat: Number(m.totalFat || 0), imageUri: m.imageUri || undefined, createdAt: m.createdAt };
  });
  return { meals };
});

async function getDaySummary(uid: string, date: string) {
  const from = `${date}T00:00:00.000Z`;
  const to = `${date}T23:59:59.999Z`;
  const snap = await mealsCol(uid).where("createdAt", ">=", from).where("createdAt", "<=", to).orderBy("createdAt", "desc").get();
  const meals = snap.docs.map((d) => {
    const m = d.data() as Record<string, unknown>;
    return { id: String(m.mealId), type: m.type, foods: m.foods, totalCalories: Number(m.totalCalories || 0), totalProtein: Number(m.totalProtein || 0), totalCarbs: Number(m.totalCarbs || 0), totalFat: Number(m.totalFat || 0), imageUri: m.imageUri || undefined, createdAt: m.createdAt };
  });
  const user = ((await userRef(uid).get()).data() || {}) as Record<string, unknown>;
  return {
    date,
    totalCalories: meals.reduce((s, m) => s + m.totalCalories, 0),
    totalProtein: meals.reduce((s, m) => s + m.totalProtein, 0),
    totalCarbs: meals.reduce((s, m) => s + m.totalCarbs, 0),
    totalFat: meals.reduce((s, m) => s + m.totalFat, 0),
    meals,
    targetCalories: user.dailyCalorieGoal,
    targetProtein: user.proteinGoal,
    targetCarbs: user.carbsGoal,
    targetFat: user.fatGoal,
  };
}

export const getDailySummary = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::meal`);
  const body = parseBody(daySchema, req.data);
  return { summary: await getDaySummary(uid, body.date) };
});

export const getWeeklySummary = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::meal`);
  const summaries: Array<Awaited<ReturnType<typeof getDaySummary>>> = [];
  const now = new Date();
  for (let i = 27; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    summaries.push(await getDaySummary(uid, d.toISOString().slice(0, 10)));
  }
  return { summaries };
});
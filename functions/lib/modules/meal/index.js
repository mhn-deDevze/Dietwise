"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getWeeklySummary = exports.getDailySummary = exports.listMeals = exports.deleteMeal = exports.createMeal = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_1 = require("../../common/firebase");
const auth_1 = require("../../common/auth");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const zod_1 = require("zod");
const foodSchema = zod_1.z.object({
    id: zod_1.z.string().min(1),
    name: zod_1.z.string().min(1),
    calories: zod_1.z.number().nonnegative(),
    protein: zod_1.z.number().nonnegative(),
    carbs: zod_1.z.number().nonnegative(),
    fat: zod_1.z.number().nonnegative(),
    portion: zod_1.z.string().min(1),
    nameUrdu: zod_1.z.string().optional(),
    imageUri: zod_1.z.string().optional(),
    warnings: zod_1.z.array(zod_1.z.string()).optional(),
});
const createMealSchema = zod_1.z.object({
    mealId: zod_1.z.string().min(1),
    type: zod_1.z.enum(["breakfast", "lunch", "dinner", "snacks"]),
    foods: zod_1.z.array(foodSchema).min(1).max(100),
    imageUri: zod_1.z.string().optional(),
    createdAt: zod_1.z.string().min(10),
});
const deleteMealSchema = zod_1.z.object({ mealId: zod_1.z.string().min(1) });
const listSchema = zod_1.z.object({ from: zod_1.z.string().min(10), to: zod_1.z.string().min(10) });
const daySchema = zod_1.z.object({ date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
function mealRef(uid, mealId) { return firebase_1.firestore.doc(`users/${uid}/meals/${mealId}`); }
function mealsCol(uid) { return firebase_1.firestore.collection(`users/${uid}/meals`); }
function userRef(uid) { return firebase_1.firestore.doc(`users/${uid}`); }
function sumTotals(foods) {
    return foods.reduce((acc, f) => ({
        totalCalories: acc.totalCalories + f.calories,
        totalProtein: acc.totalProtein + f.protein,
        totalCarbs: acc.totalCarbs + f.carbs,
        totalFat: acc.totalFat + f.fat,
    }), { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 });
}
const MAX_FREEZES = 2;
function tierFromDays(days) {
    if (days >= 100)
        return "diamond";
    if (days >= 30)
        return "gold";
    if (days >= 14)
        return "silver";
    if (days >= 7)
        return "bronze";
    return "ember";
}
function dailyRate(days) {
    if (days >= 100)
        return 4;
    if (days >= 30)
        return 3;
    if (days >= 7)
        return 2;
    return 1;
}
function milestone(days) {
    if (days === 7)
        return { tier: "Bronze", coins: 5, freezes: 0 };
    if (days === 14)
        return { tier: "Silver", coins: 10, freezes: 0 };
    if (days === 30)
        return { tier: "Gold", coins: 25, freezes: 1 };
    if (days === 60)
        return { tier: "Gold", coins: 30, freezes: 1 };
    if (days === 100)
        return { tier: "Diamond", coins: 50, freezes: 2 };
    if (days === 365)
        return { tier: "Diamond", coins: 100, freezes: 2 };
    return null;
}
function applyMealStreakPatch(profile) {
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
            milestoneAlert: null,
        };
    }
    if (!lastLogDate)
        streakDays = 1;
    else {
        const last = new Date(`${lastLogDate}T12:00:00.000Z`);
        const cur = new Date(`${today}T12:00:00.000Z`);
        const diffDays = Math.round(Math.abs(cur.getTime() - last.getTime()) / 86400000);
        if (diffDays === 1)
            streakDays += 1;
        else if (diffDays > 1) {
            if (streakFreezes > 0) {
                streakFreezes -= 1;
                streakDays += 1;
            }
            else {
                streakDays = 1;
            }
        }
    }
    const streakTier = tierFromDays(streakDays);
    nutriCoins += dailyRate(streakDays);
    let milestoneAlert = null;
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
exports.createMeal = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::meal`);
    const body = (0, validation_1.parseBody)(createMealSchema, req.data);
    const totals = sumTotals(body.foods);
    const ref = mealRef(uid, body.mealId);
    const existing = await ref.get();
    if (existing.exists)
        throw new https_1.HttpsError("already-exists", "Meal id already exists");
    await ref.set({ mealId: body.mealId, type: body.type, foods: body.foods, ...totals, imageUri: body.imageUri || null, createdAt: body.createdAt, savedAt: new Date().toISOString() });
    const pRef = userRef(uid);
    const pSnap = await pRef.get();
    const p = (pSnap.data() || {});
    const streak = applyMealStreakPatch(p);
    await pRef.set({ ...p, ...streak, updatedAt: new Date().toISOString() }, { merge: true });
    return { meal: { id: body.mealId, type: body.type, foods: body.foods, ...totals, imageUri: body.imageUri, createdAt: body.createdAt }, profile: { ...p, ...streak } };
});
exports.deleteMeal = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::meal`);
    const body = (0, validation_1.parseBody)(deleteMealSchema, req.data);
    const ref = mealRef(uid, body.mealId);
    const snap = await ref.get();
    if (!snap.exists)
        throw new https_1.HttpsError("not-found", "Meal not found");
    await ref.delete();
    return { ok: true };
});
exports.listMeals = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::meal`);
    const body = (0, validation_1.parseBody)(listSchema, req.data);
    const snap = await mealsCol(uid).where("createdAt", ">=", body.from).where("createdAt", "<=", body.to).orderBy("createdAt", "desc").get();
    const meals = snap.docs.map((d) => {
        const m = d.data();
        return { id: String(m.mealId), type: m.type, foods: m.foods, totalCalories: Number(m.totalCalories || 0), totalProtein: Number(m.totalProtein || 0), totalCarbs: Number(m.totalCarbs || 0), totalFat: Number(m.totalFat || 0), imageUri: m.imageUri || undefined, createdAt: m.createdAt };
    });
    return { meals };
});
async function getDaySummary(uid, date) {
    const from = `${date}T00:00:00.000Z`;
    const to = `${date}T23:59:59.999Z`;
    const snap = await mealsCol(uid).where("createdAt", ">=", from).where("createdAt", "<=", to).orderBy("createdAt", "desc").get();
    const meals = snap.docs.map((d) => {
        const m = d.data();
        return { id: String(m.mealId), type: m.type, foods: m.foods, totalCalories: Number(m.totalCalories || 0), totalProtein: Number(m.totalProtein || 0), totalCarbs: Number(m.totalCarbs || 0), totalFat: Number(m.totalFat || 0), imageUri: m.imageUri || undefined, createdAt: m.createdAt };
    });
    const user = ((await userRef(uid).get()).data() || {});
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
exports.getDailySummary = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::meal`);
    const body = (0, validation_1.parseBody)(daySchema, req.data);
    return { summary: await getDaySummary(uid, body.date) };
});
exports.getWeeklySummary = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::meal`);
    const summaries = [];
    const now = new Date();
    for (let i = 27; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        summaries.push(await getDaySummary(uid, d.toISOString().slice(0, 10)));
    }
    return { summaries };
});

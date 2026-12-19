"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProfile = exports.updateProfile = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_1 = require("../../common/firebase");
const auth_1 = require("../../common/auth");
const zod_1 = require("zod");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const updateProfileSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(1).max(80).optional(),
    email: zod_1.z.string().trim().email().max(120).optional(),
    gender: zod_1.z.enum(["male", "female"]).optional(),
    dob: zod_1.z.string().trim().max(40).optional(),
    weight: zod_1.z.number().finite().min(20).max(500).optional(),
    height: zod_1.z.number().finite().min(80).max(260).optional(),
    activityLevel: zod_1.z.enum(["sedentary", "light", "moderate", "active"]).optional(),
    fitnessGoal: zod_1.z.enum(["lose", "maintain", "gain"]).optional(),
    // 1,200 kcal floor: below this needs medical supervision.
    dailyCalorieGoal: zod_1.z
        .preprocess((v) => (typeof v === "number" && Number.isFinite(v) ? Math.min(7000, Math.max(1200, Math.round(v))) : v), zod_1.z.number().int())
        .optional(),
    proteinGoal: zod_1.z.number().int().min(0).max(800).optional(),
    carbsGoal: zod_1.z.number().int().min(0).max(1200).optional(),
    fatGoal: zod_1.z.number().int().min(0).max(500).optional(),
    units: zod_1.z.enum(["metric", "imperial"]).optional(),
    language: zod_1.z.enum(["en", "ur"]).optional(),
    themeMode: zod_1.z.enum(["dark", "light"]).optional(),
    // isPremium is server-owned (see syncPremiumStatus). Clients may only dismiss a milestone alert.
    milestoneAlert: zod_1.z.null().optional(),
    isOnboarded: zod_1.z.boolean().optional(),
    hasCustomGoal: zod_1.z.boolean().optional(),
    medicalConditions: zod_1.z.array(zod_1.z.string().trim().min(1).max(80)).max(20).optional(),
    aiConsentAt: zod_1.z.string().trim().max(40).optional(),
    waterGoal: zod_1.z.number().int().min(100).max(20000).optional(),
    fastingPlan: zod_1.z.enum(["12:12", "14:10", "16:8", "18:6", "20:4", "custom"]).optional(),
    reminders: zod_1.z
        .object({
        mealReminder: zod_1.z.boolean(),
        mealTimes: zod_1.z.array(zod_1.z.string().max(8)).max(20),
        waterReminder: zod_1.z.boolean(),
        waterInterval: zod_1.z.number().int().min(1).max(24),
    })
        .optional(),
});
/** Fields only Cloud Functions may write. Dropped (not rejected) so older clients keep working. */
const SERVER_OWNED_FIELDS = [
    "isPremium",
    "nutriCoins",
    "streakDays",
    "streakFreezes",
    "streakTier",
    "lastLogDate",
    "version",
    "updatedAt",
];
function stripServerOwnedFields(data) {
    if (!data || typeof data !== "object" || Array.isArray(data))
        return data;
    const copy = { ...data };
    for (const k of SERVER_OWNED_FIELDS)
        delete copy[k];
    if (copy.milestoneAlert !== null)
        delete copy.milestoneAlert;
    return copy;
}
const getProfileSchema = zod_1.z.object({}).passthrough();
exports.updateProfile = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::profile`);
    const body = (0, validation_1.parseBody)(updateProfileSchema, stripServerOwnedFields(req.data));
    const docRef = firebase_1.firestore.doc(`users/${uid}`);
    await docRef.set({ ...body, updatedAt: new Date().toISOString() }, { merge: true });
    const snap = await docRef.get();
    return { profile: snap.data() };
});
exports.getProfile = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::profile`);
    (0, validation_1.parseBody)(getProfileSchema, req.data ?? {});
    const docRef = firebase_1.firestore.doc(`users/${uid}`);
    const snap = await docRef.get();
    if (!snap.exists) {
        const defaults = {
            nutriCoins: 10,
            streakDays: 0,
            streakFreezes: 0,
            streakTier: "ember",
            isPremium: false,
            updatedAt: new Date().toISOString(),
        };
        await docRef.set(defaults, { merge: true });
        return { profile: defaults };
    }
    const data = snap.data();
    if (data.nutriCoins === undefined) {
        await docRef.set({ nutriCoins: 10, updatedAt: new Date().toISOString() }, { merge: true });
        return { profile: { ...data, nutriCoins: 10 } };
    }
    return { profile: data };
});

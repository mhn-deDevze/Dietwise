import { onCall } from "firebase-functions/v2/https";
import { firestore } from "../../common/firebase";
import { requireAuthUid } from "../../common/auth";
import { z } from "zod";
import { parseBody } from "../../common/validation";
import { enforceRateLimit } from "../../common/rateLimit";

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    email: z.string().trim().email().max(120).optional(),
    gender: z.enum(["male", "female"]).optional(),
    dob: z.string().trim().max(40).optional(),
    weight: z.number().finite().min(20).max(500).optional(),
    height: z.number().finite().min(80).max(260).optional(),
    activityLevel: z.enum(["sedentary", "light", "moderate", "active"]).optional(),
    fitnessGoal: z.enum(["lose", "maintain", "gain"]).optional(),
    // 1,200 kcal floor: below this needs medical supervision.
    dailyCalorieGoal: z
      .preprocess((v) => (typeof v === "number" && Number.isFinite(v) ? Math.min(7000, Math.max(1200, Math.round(v))) : v), z.number().int())
      .optional(),
    proteinGoal: z.number().int().min(0).max(800).optional(),
    carbsGoal: z.number().int().min(0).max(1200).optional(),
    fatGoal: z.number().int().min(0).max(500).optional(),
    units: z.enum(["metric", "imperial"]).optional(),
    language: z.enum(["en", "ur"]).optional(),
    themeMode: z.enum(["dark", "light"]).optional(),
    // isPremium is server-owned (see syncPremiumStatus). Clients may only dismiss a milestone alert.
    milestoneAlert: z.null().optional(),
    isOnboarded: z.boolean().optional(),
    hasCustomGoal: z.boolean().optional(),
    medicalConditions: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    aiConsentAt: z.string().trim().max(40).optional(),
    waterGoal: z.number().int().min(100).max(20000).optional(),
    fastingPlan: z.enum(["12:12", "14:10", "16:8", "18:6", "20:4", "custom"]).optional(),
    reminders: z
      .object({
        mealReminder: z.boolean(),
        mealTimes: z.array(z.string().max(8)).max(20),
        waterReminder: z.boolean(),
        waterInterval: z.number().int().min(1).max(24),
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
] as const;

function stripServerOwnedFields(data: unknown): unknown {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  const copy: Record<string, unknown> = { ...(data as Record<string, unknown>) };
  for (const k of SERVER_OWNED_FIELDS) delete copy[k];
  if (copy.milestoneAlert !== null) delete copy.milestoneAlert;
  return copy;
}

const getProfileSchema = z.object({}).passthrough();

export const updateProfile = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::profile`);
  const body = parseBody(updateProfileSchema, stripServerOwnedFields(req.data));

  const docRef = firestore.doc(`users/${uid}`);
  await docRef.set({ ...body, updatedAt: new Date().toISOString() }, { merge: true });

  const snap = await docRef.get();
  return { profile: snap.data() };
});

export const getProfile = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::profile`);
  parseBody(getProfileSchema, req.data ?? {});
  const docRef = firestore.doc(`users/${uid}`);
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
  const data = snap.data() as Record<string, unknown>;
  if (data.nutriCoins === undefined) {
    await docRef.set({ nutriCoins: 10, updatedAt: new Date().toISOString() }, { merge: true });
    return { profile: { ...data, nutriCoins: 10 } };
  }
  return { profile: data };
});

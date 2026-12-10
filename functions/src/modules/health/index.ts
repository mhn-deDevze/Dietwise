import { onCall } from "firebase-functions/v2/https";
import { firestore } from "../../common/firebase";
import { requireAuthUid } from "../../common/auth";
import { parseBody } from "../../common/validation";
import { enforceRateLimit } from "../../common/rateLimit";
import { z } from "zod";

const waterSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  intake: z.number().nonnegative(),
  goal: z.number().nonnegative()
});

const weightSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weight: z.number().nonnegative()
});

const fastingSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationHours: z.number().nonnegative(),
  goalHours: z.number().nonnegative()
});

export const logWater = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::health`);
  const body = parseBody(waterSchema, req.data);
  const ref = firestore.doc(`users/${uid}/water/${body.date}`);
  await ref.set({ ...body, savedAt: new Date().toISOString() });
  return { ok: true };
});

export const logWeight = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::health`);
  const body = parseBody(weightSchema, req.data);
  const ref = firestore.doc(`users/${uid}/weight/${body.date}`);
  await ref.set({ ...body, savedAt: new Date().toISOString() });
  return { ok: true };
});

export const logFasting = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::health`);
  const body = parseBody(fastingSchema, req.data);
  const ref = firestore.doc(`users/${uid}/fasts/${body.date}`);
  await ref.set({ ...body, savedAt: new Date().toISOString() });
  return { ok: true };
});

export const getHealthHistory = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::health`);

  const [waterSnap, weightSnap, fastingSnap] = await Promise.all([
    firestore.collection(`users/${uid}/water`).get(),
    firestore.collection(`users/${uid}/weight`).get(),
    firestore.collection(`users/${uid}/fasts`).get(),
  ]);

  const waterHistory = waterSnap.docs.map(d => d.data());
  const weightHistory = weightSnap.docs.map(d => d.data());
  const fastingHistory = fastingSnap.docs.map(d => d.data());

  return { waterHistory, weightHistory, fastingHistory };
});

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getHealthHistory = exports.logFasting = exports.logWeight = exports.logWater = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_1 = require("../../common/firebase");
const auth_1 = require("../../common/auth");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const zod_1 = require("zod");
const waterSchema = zod_1.z.object({
    date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    intake: zod_1.z.number().nonnegative(),
    goal: zod_1.z.number().nonnegative()
});
const weightSchema = zod_1.z.object({
    date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    weight: zod_1.z.number().nonnegative()
});
const fastingSchema = zod_1.z.object({
    date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    durationHours: zod_1.z.number().nonnegative(),
    goalHours: zod_1.z.number().nonnegative()
});
exports.logWater = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::health`);
    const body = (0, validation_1.parseBody)(waterSchema, req.data);
    const ref = firebase_1.firestore.doc(`users/${uid}/water/${body.date}`);
    await ref.set({ ...body, savedAt: new Date().toISOString() });
    return { ok: true };
});
exports.logWeight = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::health`);
    const body = (0, validation_1.parseBody)(weightSchema, req.data);
    const ref = firebase_1.firestore.doc(`users/${uid}/weight/${body.date}`);
    await ref.set({ ...body, savedAt: new Date().toISOString() });
    return { ok: true };
});
exports.logFasting = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::health`);
    const body = (0, validation_1.parseBody)(fastingSchema, req.data);
    const ref = firebase_1.firestore.doc(`users/${uid}/fasts/${body.date}`);
    await ref.set({ ...body, savedAt: new Date().toISOString() });
    return { ok: true };
});
exports.getHealthHistory = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::health`);
    const [waterSnap, weightSnap, fastingSnap] = await Promise.all([
        firebase_1.firestore.collection(`users/${uid}/water`).get(),
        firebase_1.firestore.collection(`users/${uid}/weight`).get(),
        firebase_1.firestore.collection(`users/${uid}/fasts`).get(),
    ]);
    const waterHistory = waterSnap.docs.map(d => d.data());
    const weightHistory = weightSnap.docs.map(d => d.data());
    const fastingHistory = fastingSnap.docs.map(d => d.data());
    return { waterHistory, weightHistory, fastingHistory };
});

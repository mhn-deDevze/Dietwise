"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportAiResult = void 0;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-admin/firestore");
const zod_1 = require("zod");
const firebase_1 = require("../../common/firebase");
const auth_1 = require("../../common/auth");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const reasons = ["wrong_food", "wrong_amount", "offensive", "other"];
const foodSchema = zod_1.z.object({
    name: zod_1.z.string().trim().max(120),
    calories: zod_1.z.number().finite().min(0).max(20000),
});
const reportSchema = zod_1.z.object({
    reason: zod_1.z.enum(reasons),
    note: zod_1.z.string().trim().max(500).optional(),
    source: zod_1.z.enum(["photo", "text", "voice", "barcode", "unknown"]).default("unknown"),
    foods: zod_1.z.array(foodSchema).max(30).default([]),
});
/**
 * Lets a user flag an AI result from inside the app (Google Play AI-generated
 * content policy; App Store 1.4.1 accuracy). Reports go to ai_reports, which
 * clients can't read or write directly (default deny in firestore.rules).
 * No photo or audio is stored: only the food names and calories shown on screen.
 */
exports.reportAiResult = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::report`);
    const body = (0, validation_1.parseBody)(reportSchema, req.data);
    await firebase_1.firestore.collection("ai_reports").add({
        uid,
        reason: body.reason,
        note: body.note ?? "",
        source: body.source,
        foods: body.foods,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
    return { received: true };
});

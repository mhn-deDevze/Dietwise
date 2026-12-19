import { onCall } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { firestore } from "../../common/firebase";
import { requireAuthUid } from "../../common/auth";
import { parseBody } from "../../common/validation";
import { enforceRateLimit } from "../../common/rateLimit";

const reasons = ["wrong_food", "wrong_amount", "offensive", "other"] as const;

const foodSchema = z.object({
  name: z.string().trim().max(120),
  calories: z.number().finite().min(0).max(20000),
});

const reportSchema = z.object({
  reason: z.enum(reasons),
  note: z.string().trim().max(500).optional(),
  source: z.enum(["photo", "text", "voice", "barcode", "unknown"]).default("unknown"),
  foods: z.array(foodSchema).max(30).default([]),
});

/**
 * Lets a user flag an AI result from inside the app (Google Play AI-generated
 * content policy; App Store 1.4.1 accuracy). Reports go to ai_reports, which
 * clients can't read or write directly (default deny in firestore.rules).
 * No photo or audio is stored: only the food names and calories shown on screen.
 */
export const reportAiResult = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::report`);
  const body = parseBody(reportSchema, req.data);

  await firestore.collection("ai_reports").add({
    uid,
    reason: body.reason,
    note: body.note ?? "",
    source: body.source,
    foods: body.foods,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { received: true };
});

import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { requireAuthUid } from "../../common/auth";
import { firestore } from "../../common/firebase";
import { parseBody } from "../../common/validation";
import { enforceRateLimit } from "../../common/rateLimit";
import { z } from "zod";

const scanTextSchema = z.object({ text: z.string().min(1).max(4000) });
const scanImageSchema = z.object({ imageBase64: z.string().min(20).max(12_000_000) });
const scanBarcodeSchema = z.object({ barcode: z.string().trim().regex(/^\d{8,14}$/, "Barcode must be 8 to 14 digits") });
// About 3 minutes of 128 kbps AAC, base64-encoded; the app stops recording at 60 seconds.
const scanAudioSchema = z.object({ audioBase64: z.string().min(20).max(4_000_000) });

const dailyInsightMealSchema = z.object({
  type: z.enum(["breakfast", "lunch", "dinner", "snacks"]),
  foods: z
    .array(
      z.object({
        name: z.string().max(200),
        calories: z.number(),
        protein: z.number(),
        carbs: z.number(),
        fat: z.number(),
      })
    )
    .max(40),
});
const dailyInsightSchema = z.object({
  meals: z.array(dailyInsightMealSchema).max(12),
});

const AI_COST = 3;

/** Binds Secret Manager in production; emulator reads OPENAI_API_KEY from env (e.g. functions/.env). */
const openAiApiKey = defineSecret("OPENAI_API_KEY");

const aiCallableOptions = { secrets: [openAiApiKey] };
/** Whisper + meal JSON can exceed default 60s on cold start / long clips. */
const aiAudioCallableOptions = { secrets: [openAiApiKey], timeoutSeconds: 120 };

function userRef(uid: string) {
  return firestore.doc(`users/${uid}`);
}

async function consumeCoinsForScan(uid: string): Promise<{ deducted: boolean; nutriCoins: number; isPremium: boolean; medicalConditions: string[] }> {
  const ref = userRef(uid);
  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Profile not found");
    const p = snap.data() as Record<string, unknown>;
    const isPremium = Boolean(p.isPremium);
    const currentCoins = Number(p.nutriCoins || 0);
    const medicalConditions = Array.isArray(p.medicalConditions) ? (p.medicalConditions as string[]) : [];

    if (isPremium) return { deducted: false, nutriCoins: currentCoins, isPremium, medicalConditions };

    if (currentCoins < AI_COST) {
      throw new HttpsError("failed-precondition", "INSUFFICIENT_COINS");
    }

    tx.update(ref, {
      nutriCoins: currentCoins - AI_COST,
      version: Number(p.version || 0) + 1,
      updatedAt: new Date().toISOString(),
    });

    return { deducted: true, nutriCoins: currentCoins - AI_COST, isPremium, medicalConditions };
  });
}

/** Fails fast when a free user cannot pay for a scan, before any paid API call. */
async function assertCanAffordScan(uid: string): Promise<Record<string, unknown>> {
  const snap = await userRef(uid).get();
  if (!snap.exists) throw new HttpsError("not-found", "Profile not found");
  const p = snap.data() as Record<string, unknown>;
  if (!Boolean(p.isPremium) && Number(p.nutriCoins || 0) < AI_COST) {
    throw new HttpsError("failed-precondition", "INSUFFICIENT_COINS");
  }
  return p;
}

async function refundCoins(uid: string): Promise<void> {
  const ref = userRef(uid);
  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const p = snap.data() as Record<string, unknown>;
    tx.update(ref, {
      nutriCoins: Number(p.nutriCoins || 0) + AI_COST,
      version: Number(p.version || 0) + 1,
      updatedAt: new Date().toISOString(),
    });
  });
}

async function openAiJson(apiKey: string, model: string, messages: Array<{ role: string; content: unknown }>): Promise<string> {
  if (!apiKey) throw new HttpsError("failed-precondition", "OPENAI_NOT_CONFIGURED");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      response_format: { type: "json_object" },
      max_tokens: 1200,
      temperature: 0.2,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new HttpsError("internal", `OPENAI_ERROR: ${res.status} ${body}`);
  }
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new HttpsError("internal", "OPENAI_EMPTY");
  return content;
}

function resolveOpenAiKey(): string {
  return openAiApiKey.value() || process.env.OPENAI_API_KEY_LOCAL || "";
}

function parseDataUrlWithMime(input: string): { mime: string; base64: string } {
  const trimmed = input.trim();
  const m = /^data:([^;]+);base64,(.+)$/s.exec(trimmed);
  if (m) return { mime: m[1].trim(), base64: m[2].replace(/\s/g, "") };
  return { mime: "audio/m4a", base64: trimmed.replace(/\s/g, "") };
}

function extensionFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("webm")) return "webm";
  if (m.includes("wav")) return "wav";
  if (m.includes("flac")) return "flac";
  if (m.includes("ogg") || m.includes("opus")) return "ogg";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("mp4") || m.includes("m4a")) return "m4a";
  return "m4a";
}

async function transcribeSpeech(apiKey: string, audioPayload: string): Promise<string> {
  if (!apiKey) throw new HttpsError("failed-precondition", "OPENAI_NOT_CONFIGURED");
  const { mime, base64 } = parseDataUrlWithMime(audioPayload);
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64, "base64");
  } catch {
    throw new HttpsError("invalid-argument", "Invalid audio encoding");
  }
  if (buffer.length < 80) throw new HttpsError("invalid-argument", "Audio too short");
  if (buffer.length > 24_000_000) throw new HttpsError("invalid-argument", "Audio too large");

  const ext = extensionFromMime(mime);
  const filename = `speech.${ext}`;
  const whisperModel = process.env.OPENAI_WHISPER_MODEL || "whisper-1";

  const blob = new Blob([Uint8Array.from(buffer)], { type: mime });
  const form = new FormData();
  form.append("file", blob, filename);
  form.append("model", whisperModel);
  form.append("response_format", "json");

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new HttpsError("internal", `WHISPER_ERROR: ${res.status} ${errBody.slice(0, 800)}`);
  }
  const data = (await res.json()) as { text?: string };
  return String(data.text || "").trim();
}

function parseFoods(content: string) {
  const raw = JSON.parse(content) as { foods?: Array<Record<string, unknown>>; confidence?: number };
  const foodsRaw = raw.foods || [];
  const foods = foodsRaw.map((f) => ({
    id: `ai_${Math.random().toString(36).slice(2, 11)}`,
    name: String(f.name || "Food"),
    calories: Math.max(0, Math.round(Number(f.calories) || 0)),
    protein: Math.max(0, Math.round(Number(f.protein) || 0)),
    carbs: Math.max(0, Math.round(Number(f.carbs) || 0)),
    fat: Math.max(0, Math.round(Number(f.fat) || 0)),
    portion: String(f.portion || "1 serving"),
    ...(Array.isArray(f.warnings) ? { warnings: (f.warnings as unknown[]).map(String) } : {}),
  }));
  return {
    foods,
    confidence: Math.min(1, Math.max(0, Number(raw.confidence) || 0.7)),
  };
}

function promptBase(conditions: string[]) {
  return `Return only JSON: {"foods":[{"name":"","calories":0,"protein":0,"carbs":0,"fat":0,"portion":""}],"confidence":0.8}. Conditions: ${conditions.join(",") || "none"}`;
}

async function runAiScan(uid: string, apiKey: string, messages: Array<{ role: string; content: unknown }>) {
  const spend = await consumeCoinsForScan(uid);
  try {
    const freeModel = process.env.OPENAI_MODEL_FREE || "gpt-4o-mini";
    const premiumModel = process.env.OPENAI_MODEL_PREMIUM || "gpt-4o";
    const model = spend.isPremium ? premiumModel : freeModel;
    const content = await openAiJson(apiKey, model, messages);
    const parsed = parseFoods(content);
    return { ...parsed, nutriCoins: spend.nutriCoins };
  } catch (e) {
    if (spend.deducted) await refundCoins(uid);
    throw e;
  }
}

export const aiScanText = onCall(aiCallableOptions, async (req) => {
  const apiKey = resolveOpenAiKey();
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::ai`);
  const body = parseBody(scanTextSchema, req.data);
  const profile = (await userRef(uid).get()).data() as Record<string, unknown> | undefined;
  const conditions = Array.isArray(profile?.medicalConditions) ? (profile!.medicalConditions as string[]) : [];
  return runAiScan(uid, apiKey, [
    { role: "system", content: promptBase(conditions) },
    { role: "user", content: body.text },
  ]);
});

export const aiScanImage = onCall(aiCallableOptions, async (req) => {
  const apiKey = resolveOpenAiKey();
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::ai`);
  const body = parseBody(scanImageSchema, req.data);
  const profile = (await userRef(uid).get()).data() as Record<string, unknown> | undefined;
  const conditions = Array.isArray(profile?.medicalConditions) ? (profile!.medicalConditions as string[]) : [];
  const image = body.imageBase64.startsWith("data:") ? body.imageBase64 : `data:image/jpeg;base64,${body.imageBase64}`;
  return runAiScan(uid, apiKey, [
    { role: "system", content: promptBase(conditions) },
    {
      role: "user",
      content: [
        { type: "text", text: "Identify foods and estimate macros" },
        { type: "image_url", image_url: { url: image, detail: "low" } },
      ],
    },
  ]);
});

type OffNutriments = Record<string, number | string | undefined>;
type OffProduct = {
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: OffNutriments;
};

function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Real nutrition facts from Open Food Facts, per serving when known, else per 100 g. */
export function foodFromOpenFoodFacts(barcode: string, p: OffProduct) {
  const n = p.nutriments || {};
  const perServing = num(n["energy-kcal_serving"]) !== null;
  const pick = (key: string) => num(n[`${key}_${perServing ? "serving" : "100g"}`]);
  let kcal = pick("energy-kcal");
  if (kcal === null) {
    const kj = pick("energy");
    kcal = kj === null ? null : kj / 4.184;
  }
  if (kcal === null) return null;
  const name = [p.brands?.split(",")[0]?.trim(), (p.product_name || p.product_name_en || "").trim()]
    .filter(Boolean)
    .join(" ") || `Product ${barcode}`;
  return {
    id: `off_${barcode}`,
    name: name.slice(0, 120),
    calories: Math.round(kcal),
    protein: Math.round(pick("proteins") ?? 0),
    carbs: Math.round(pick("carbohydrates") ?? 0),
    fat: Math.round(pick("fat") ?? 0),
    portion: perServing ? String(p.serving_size || "1 serving").slice(0, 60) : "100 g",
  };
}

/**
 * Barcode lookup in Open Food Facts (real product data, no AI, no coin cost).
 * Kept under the aiScanBarcode name so existing app versions keep working.
 */
export const aiScanBarcode = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::ai`);
  const body = parseBody(scanBarcodeSchema, req.data);
  const url = `https://world.openfoodfacts.org/api/v2/product/${body.barcode}.json?fields=product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
  let json: { status?: number; product?: OffProduct };
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Dietwise/1.0 (+https://github.com/mhn-deDevze/Dietwise)" } });
    if (res.status === 404) json = { status: 0 };
    else if (!res.ok) throw new Error(`Open Food Facts ${res.status}`);
    else json = (await res.json()) as typeof json;
  } catch {
    throw new HttpsError("unavailable", "Barcode lookup is unavailable right now. Try again or log it by photo.");
  }
  const food = json.status === 1 && json.product ? foodFromOpenFoodFacts(body.barcode, json.product) : null;
  if (!food) {
    throw new HttpsError("not-found", "BARCODE_NOT_FOUND");
  }
  return { foods: [food], confidence: 1 };
});

export const aiScanAudio = onCall(aiAudioCallableOptions, async (req) => {
  const apiKey = resolveOpenAiKey();
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::ai`);
  const body = parseBody(scanAudioSchema, req.data);
  // Check the balance before paying for transcription; coins are charged in runAiScan.
  const profile = await assertCanAffordScan(uid);
  const transcript = await transcribeSpeech(apiKey, body.audioBase64);
  if (!transcript) {
    throw new HttpsError("invalid-argument", "Could not understand the recording. Try speaking more clearly or closer to the mic.");
  }
  const conditions = Array.isArray(profile?.medicalConditions) ? (profile!.medicalConditions as string[]) : [];
  return runAiScan(uid, apiKey, [
    { role: "system", content: promptBase(conditions) },
    {
      role: "user",
      content: `The user described their meal in speech. Transcript (may be imperfect):\n${transcript}`,
    },
  ]);
});

export const generateDailyInsight = onCall(aiCallableOptions, async (req) => {
  const apiKey = resolveOpenAiKey();
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::ai_insight`);
  const body = parseBody(dailyInsightSchema, req.data);
  const profileSnap = await userRef(uid).get();
  if (!profileSnap.exists) throw new HttpsError("not-found", "Profile not found");
  const profile = profileSnap.data() as Record<string, unknown>;
  if (!Boolean(profile.isPremium)) {
    throw new HttpsError("permission-denied", "Premium only");
  }
  const conditions = Array.isArray(profile.medicalConditions) ? (profile.medicalConditions as string[]) : [];
  const model = process.env.OPENAI_MODEL_INSIGHT || "gpt-4o-mini";
  const condNote = conditions.length ? ` User context (not a diagnosis): ${conditions.join(", ")}.` : "";
  const system = `Return only JSON: {"insight":""}. You are a concise nutrition coach.${condNote} Write one short paragraph (max 90 words) in plain English about today's logged foods: highlight a win, suggest one concrete improvement (variety, fiber, protein balance, etc.). Do not invent foods that are not in the payload. No medical claims.`;

  const content = await openAiJson(apiKey, model, [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify({ meals: body.meals }) },
  ]);
  let raw: { insight?: string };
  try {
    raw = JSON.parse(content) as { insight?: string };
  } catch {
    throw new HttpsError("internal", "INSIGHT_PARSE");
  }
  const insight = String(raw.insight || "").trim().slice(0, 1200);
  if (!insight) throw new HttpsError("internal", "EMPTY_INSIGHT");
  return { insight };
});

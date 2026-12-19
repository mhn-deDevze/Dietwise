"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateDailyInsight = exports.aiScanAudio = exports.aiScanBarcode = exports.aiScanImage = exports.aiScanText = void 0;
exports.foodFromOpenFoodFacts = foodFromOpenFoodFacts;
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const auth_1 = require("../../common/auth");
const firebase_1 = require("../../common/firebase");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const zod_1 = require("zod");
const scanTextSchema = zod_1.z.object({ text: zod_1.z.string().min(1).max(4000) });
const scanImageSchema = zod_1.z.object({ imageBase64: zod_1.z.string().min(20).max(12_000_000) });
const scanBarcodeSchema = zod_1.z.object({ barcode: zod_1.z.string().trim().regex(/^\d{8,14}$/, "Barcode must be 8 to 14 digits") });
// About 3 minutes of 128 kbps AAC, base64-encoded; the app stops recording at 60 seconds.
const scanAudioSchema = zod_1.z.object({ audioBase64: zod_1.z.string().min(20).max(4_000_000) });
const dailyInsightMealSchema = zod_1.z.object({
    type: zod_1.z.enum(["breakfast", "lunch", "dinner", "snacks"]),
    foods: zod_1.z
        .array(zod_1.z.object({
        name: zod_1.z.string().max(200),
        calories: zod_1.z.number(),
        protein: zod_1.z.number(),
        carbs: zod_1.z.number(),
        fat: zod_1.z.number(),
    }))
        .max(40),
});
const dailyInsightSchema = zod_1.z.object({
    meals: zod_1.z.array(dailyInsightMealSchema).max(12),
});
const AI_COST = 3;
/** Binds Secret Manager in production; emulator reads OPENAI_API_KEY from env (e.g. functions/.env). */
const openAiApiKey = (0, params_1.defineSecret)("OPENAI_API_KEY");
const aiCallableOptions = { secrets: [openAiApiKey] };
/** Whisper + meal JSON can exceed default 60s on cold start / long clips. */
const aiAudioCallableOptions = { secrets: [openAiApiKey], timeoutSeconds: 120 };
function userRef(uid) {
    return firebase_1.firestore.doc(`users/${uid}`);
}
async function consumeCoinsForScan(uid) {
    const ref = userRef(uid);
    return firebase_1.firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists)
            throw new https_1.HttpsError("not-found", "Profile not found");
        const p = snap.data();
        const isPremium = Boolean(p.isPremium);
        const currentCoins = Number(p.nutriCoins || 0);
        const medicalConditions = Array.isArray(p.medicalConditions) ? p.medicalConditions : [];
        if (isPremium)
            return { deducted: false, nutriCoins: currentCoins, isPremium, medicalConditions };
        if (currentCoins < AI_COST) {
            throw new https_1.HttpsError("failed-precondition", "INSUFFICIENT_COINS");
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
async function assertCanAffordScan(uid) {
    const snap = await userRef(uid).get();
    if (!snap.exists)
        throw new https_1.HttpsError("not-found", "Profile not found");
    const p = snap.data();
    if (!Boolean(p.isPremium) && Number(p.nutriCoins || 0) < AI_COST) {
        throw new https_1.HttpsError("failed-precondition", "INSUFFICIENT_COINS");
    }
    return p;
}
async function refundCoins(uid) {
    const ref = userRef(uid);
    await firebase_1.firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists)
            return;
        const p = snap.data();
        tx.update(ref, {
            nutriCoins: Number(p.nutriCoins || 0) + AI_COST,
            version: Number(p.version || 0) + 1,
            updatedAt: new Date().toISOString(),
        });
    });
}
async function openAiJson(apiKey, model, messages) {
    if (!apiKey)
        throw new https_1.HttpsError("failed-precondition", "OPENAI_NOT_CONFIGURED");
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
        throw new https_1.HttpsError("internal", `OPENAI_ERROR: ${res.status} ${body}`);
    }
    const data = (await res.json());
    const content = data?.choices?.[0]?.message?.content;
    if (!content)
        throw new https_1.HttpsError("internal", "OPENAI_EMPTY");
    return content;
}
function resolveOpenAiKey() {
    return openAiApiKey.value() || process.env.OPENAI_API_KEY_LOCAL || "";
}
function parseDataUrlWithMime(input) {
    const trimmed = input.trim();
    const m = /^data:([^;]+);base64,(.+)$/s.exec(trimmed);
    if (m)
        return { mime: m[1].trim(), base64: m[2].replace(/\s/g, "") };
    return { mime: "audio/m4a", base64: trimmed.replace(/\s/g, "") };
}
function extensionFromMime(mime) {
    const m = mime.toLowerCase();
    if (m.includes("webm"))
        return "webm";
    if (m.includes("wav"))
        return "wav";
    if (m.includes("flac"))
        return "flac";
    if (m.includes("ogg") || m.includes("opus"))
        return "ogg";
    if (m.includes("mpeg") || m.includes("mp3"))
        return "mp3";
    if (m.includes("mp4") || m.includes("m4a"))
        return "m4a";
    return "m4a";
}
async function transcribeSpeech(apiKey, audioPayload) {
    if (!apiKey)
        throw new https_1.HttpsError("failed-precondition", "OPENAI_NOT_CONFIGURED");
    const { mime, base64 } = parseDataUrlWithMime(audioPayload);
    let buffer;
    try {
        buffer = Buffer.from(base64, "base64");
    }
    catch {
        throw new https_1.HttpsError("invalid-argument", "Invalid audio encoding");
    }
    if (buffer.length < 80)
        throw new https_1.HttpsError("invalid-argument", "Audio too short");
    if (buffer.length > 24_000_000)
        throw new https_1.HttpsError("invalid-argument", "Audio too large");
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
        throw new https_1.HttpsError("internal", `WHISPER_ERROR: ${res.status} ${errBody.slice(0, 800)}`);
    }
    const data = (await res.json());
    return String(data.text || "").trim();
}
function parseFoods(content) {
    const raw = JSON.parse(content);
    const foodsRaw = raw.foods || [];
    const foods = foodsRaw.map((f) => ({
        id: `ai_${Math.random().toString(36).slice(2, 11)}`,
        name: String(f.name || "Food"),
        calories: Math.max(0, Math.round(Number(f.calories) || 0)),
        protein: Math.max(0, Math.round(Number(f.protein) || 0)),
        carbs: Math.max(0, Math.round(Number(f.carbs) || 0)),
        fat: Math.max(0, Math.round(Number(f.fat) || 0)),
        portion: String(f.portion || "1 serving"),
        ...(Array.isArray(f.warnings) ? { warnings: f.warnings.map(String) } : {}),
    }));
    return {
        foods,
        confidence: Math.min(1, Math.max(0, Number(raw.confidence) || 0.7)),
    };
}
function promptBase(conditions) {
    return `Return only JSON: {"foods":[{"name":"","calories":0,"protein":0,"carbs":0,"fat":0,"portion":""}],"confidence":0.8}. Conditions: ${conditions.join(",") || "none"}`;
}
async function runAiScan(uid, apiKey, messages) {
    const spend = await consumeCoinsForScan(uid);
    try {
        const freeModel = process.env.OPENAI_MODEL_FREE || "gpt-4o-mini";
        const premiumModel = process.env.OPENAI_MODEL_PREMIUM || "gpt-4o";
        const model = spend.isPremium ? premiumModel : freeModel;
        const content = await openAiJson(apiKey, model, messages);
        const parsed = parseFoods(content);
        return { ...parsed, nutriCoins: spend.nutriCoins };
    }
    catch (e) {
        if (spend.deducted)
            await refundCoins(uid);
        throw e;
    }
}
exports.aiScanText = (0, https_1.onCall)(aiCallableOptions, async (req) => {
    const apiKey = resolveOpenAiKey();
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::ai`);
    const body = (0, validation_1.parseBody)(scanTextSchema, req.data);
    const profile = (await userRef(uid).get()).data();
    const conditions = Array.isArray(profile?.medicalConditions) ? profile.medicalConditions : [];
    return runAiScan(uid, apiKey, [
        { role: "system", content: promptBase(conditions) },
        { role: "user", content: body.text },
    ]);
});
exports.aiScanImage = (0, https_1.onCall)(aiCallableOptions, async (req) => {
    const apiKey = resolveOpenAiKey();
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::ai`);
    const body = (0, validation_1.parseBody)(scanImageSchema, req.data);
    const profile = (await userRef(uid).get()).data();
    const conditions = Array.isArray(profile?.medicalConditions) ? profile.medicalConditions : [];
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
function num(v) {
    const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
    return Number.isFinite(n) && n >= 0 ? n : null;
}
/** Real nutrition facts from Open Food Facts, per serving when known, else per 100 g. */
function foodFromOpenFoodFacts(barcode, p) {
    const n = p.nutriments || {};
    const perServing = num(n["energy-kcal_serving"]) !== null;
    const pick = (key) => num(n[`${key}_${perServing ? "serving" : "100g"}`]);
    let kcal = pick("energy-kcal");
    if (kcal === null) {
        const kj = pick("energy");
        kcal = kj === null ? null : kj / 4.184;
    }
    if (kcal === null)
        return null;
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
exports.aiScanBarcode = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::ai`);
    const body = (0, validation_1.parseBody)(scanBarcodeSchema, req.data);
    const url = `https://world.openfoodfacts.org/api/v2/product/${body.barcode}.json?fields=product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    let json;
    try {
        const res = await fetch(url, { headers: { "User-Agent": "Dietwise/1.0 (+https://github.com/mhn-deDevze/Dietwise)" } });
        if (res.status === 404)
            json = { status: 0 };
        else if (!res.ok)
            throw new Error(`Open Food Facts ${res.status}`);
        else
            json = (await res.json());
    }
    catch {
        throw new https_1.HttpsError("unavailable", "Barcode lookup is unavailable right now. Try again or log it by photo.");
    }
    const food = json.status === 1 && json.product ? foodFromOpenFoodFacts(body.barcode, json.product) : null;
    if (!food) {
        throw new https_1.HttpsError("not-found", "BARCODE_NOT_FOUND");
    }
    return { foods: [food], confidence: 1 };
});
exports.aiScanAudio = (0, https_1.onCall)(aiAudioCallableOptions, async (req) => {
    const apiKey = resolveOpenAiKey();
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::ai`);
    const body = (0, validation_1.parseBody)(scanAudioSchema, req.data);
    // Check the balance before paying for transcription; coins are charged in runAiScan.
    const profile = await assertCanAffordScan(uid);
    const transcript = await transcribeSpeech(apiKey, body.audioBase64);
    if (!transcript) {
        throw new https_1.HttpsError("invalid-argument", "Could not understand the recording. Try speaking more clearly or closer to the mic.");
    }
    const conditions = Array.isArray(profile?.medicalConditions) ? profile.medicalConditions : [];
    return runAiScan(uid, apiKey, [
        { role: "system", content: promptBase(conditions) },
        {
            role: "user",
            content: `The user described their meal in speech. Transcript (may be imperfect):\n${transcript}`,
        },
    ]);
});
exports.generateDailyInsight = (0, https_1.onCall)(aiCallableOptions, async (req) => {
    const apiKey = resolveOpenAiKey();
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::ai_insight`);
    const body = (0, validation_1.parseBody)(dailyInsightSchema, req.data);
    const profileSnap = await userRef(uid).get();
    if (!profileSnap.exists)
        throw new https_1.HttpsError("not-found", "Profile not found");
    const profile = profileSnap.data();
    if (!Boolean(profile.isPremium)) {
        throw new https_1.HttpsError("permission-denied", "Premium only");
    }
    const conditions = Array.isArray(profile.medicalConditions) ? profile.medicalConditions : [];
    const model = process.env.OPENAI_MODEL_INSIGHT || "gpt-4o-mini";
    const condNote = conditions.length ? ` User context (not a diagnosis): ${conditions.join(", ")}.` : "";
    const system = `Return only JSON: {"insight":""}. You are a concise nutrition coach.${condNote} Write one short paragraph (max 90 words) in plain English about today's logged foods: highlight a win, suggest one concrete improvement (variety, fiber, protein balance, etc.). Do not invent foods that are not in the payload. No medical claims.`;
    const content = await openAiJson(apiKey, model, [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify({ meals: body.meals }) },
    ]);
    let raw;
    try {
        raw = JSON.parse(content);
    }
    catch {
        throw new https_1.HttpsError("internal", "INSIGHT_PARSE");
    }
    const insight = String(raw.insight || "").trim().slice(0, 1200);
    if (!insight)
        throw new https_1.HttpsError("internal", "EMPTY_INSIGHT");
    return { insight };
});

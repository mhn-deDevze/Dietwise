"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.foodSearch = void 0;
const https_1 = require("firebase-functions/v2/https");
const auth_1 = require("../../common/auth");
const firebase_1 = require("../../common/firebase");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const zod_1 = require("zod");
const cache = new Map();
const CACHE_TTL_MS = 1000 * 60 * 60;
const searchSchema = zod_1.z.object({ q: zod_1.z.string().min(2), limit: zod_1.z.number().int().min(1).max(50).default(20) });
function norm(s) {
    return s.trim().toLowerCase().replace(/\s+/g, " ");
}
function detectIntent(q) {
    const s = q.trim();
    if (/\b(inc|llc|Â®|â„¢)\b|[A-Z]{3,}/.test(s))
        return "branded";
    if (/\b(curry|pizza|burger|biryani|stew|sandwich|pasta|taco)\b/i.test(s))
        return "dish";
    if (s.split(/\s+/).length <= 2)
        return "ingredient";
    return "dish";
}
function rank(items, query) {
    const q = norm(query);
    const intent = detectIntent(query);
    for (const it of items) {
        const n = norm(it.name);
        let s = it.dataQualityScore * 8;
        if (n === q)
            s += 20;
        else if (n.startsWith(q))
            s += 10;
        else if (n.includes(q))
            s += 5;
        if (intent === "ingredient" && (it.source === "usda_import" || it.source === "usda_live"))
            s += 5;
        if (intent === "dish" && (it.source === "ifct" || it.source === "custom"))
            s += 3;
        it.score = s;
    }
    return items.sort((a, b) => b.score - a.score);
}
function diversify(items, limit) {
    const buckets = new Map();
    items.forEach((i) => {
        const k = i.source || "unknown";
        if (!buckets.has(k))
            buckets.set(k, []);
        buckets.get(k).push(i);
    });
    const keys = [...buckets.keys()];
    const out = [];
    let idx = 0;
    while (out.length < limit && keys.length) {
        const key = keys[idx % keys.length];
        const arr = buckets.get(key);
        if (!arr.length) {
            keys.splice(keys.indexOf(key), 1);
            idx = 0;
            continue;
        }
        out.push(arr.shift());
        idx++;
    }
    return out;
}
async function queryFirestoreFoods(q, limit) {
    const search = norm(q);
    const snap = await firebase_1.firestore.collection("foods").limit(120).get();
    const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const filtered = all.filter((f) => norm(String(f.name || "")).includes(search));
    return filtered.slice(0, limit).map((f) => ({
        id: String(f.id),
        name: String(f.name || "Unknown"),
        calories: Number(f.calories || 0),
        protein: Number(f.protein || 0),
        carbs: Number(f.carbs || 0),
        fat: Number(f.fat || 0),
        portion: String(f.portion || "100g"),
        source: String(f.source || "custom"),
        dataQualityScore: Number(f.dataQualityScore || 0.5),
        score: 0,
    }));
}
async function queryUsdaConditional(q, localHits) {
    const apiKey = process.env.USDA_API_KEY || "";
    if (!apiKey)
        return [];
    if (localHits >= 8 && q.length < 10)
        return [];
    const ck = `${norm(q)}::10`;
    const now = Date.now();
    const c = cache.get(ck);
    if (c && c.expires > now)
        return c.results;
    const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(q)}&pageSize=10&dataType=Foundation,SR%20Legacy&api_key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (!res.ok)
        return [];
    const data = (await res.json());
    const foods = data.foods || [];
    const rows = foods
        .map((food) => {
        const nutrients = food.foodNutrients || [];
        const getN = (id) => {
            const n = nutrients.find((x) => Number(x.nutrientId) === id);
            return n ? Math.round(Number(n.value) || 0) : 0;
        };
        return {
            id: `usda_${String(food.fdcId || "")}`,
            name: String(food.description || "Unknown"),
            calories: getN(1008),
            protein: getN(1003),
            carbs: getN(1005),
            fat: getN(1004),
            portion: food.servingSize ? `${food.servingSize}${String(food.servingSizeUnit || "g")}` : "100g",
            source: "usda_live",
            dataQualityScore: 0.85,
            score: 0,
        };
    })
        .filter((r) => r.calories > 0);
    cache.set(ck, { expires: now + CACHE_TTL_MS, results: rows });
    return rows;
}
exports.foodSearch = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::food`);
    const body = (0, validation_1.parseBody)(searchSchema, req.data ?? {});
    const fromStore = await queryFirestoreFoods(body.q, Math.max(20, body.limit ?? 20));
    const fromUsda = await queryUsdaConditional(body.q, fromStore.length);
    const map = new Map();
    [...fromStore, ...fromUsda].forEach((r) => {
        if (!map.has(r.id))
            map.set(r.id, r);
    });
    const ranked = rank([...map.values()], body.q);
    const mixed = diversify(ranked, body.limit ?? 20);
    return {
        results: mixed.map((r) => ({
            id: r.id,
            name: r.name,
            calories: r.calories,
            protein: r.protein,
            carbs: r.carbs,
            fat: r.fat,
            portion: r.portion,
            source: r.source,
        })),
    };
});

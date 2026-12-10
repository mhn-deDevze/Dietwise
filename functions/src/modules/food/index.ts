import { onCall } from "firebase-functions/v2/https";
import { requireAuthUid } from "../../common/auth";
import { firestore } from "../../common/firebase";
import { parseBody } from "../../common/validation";
import { enforceRateLimit } from "../../common/rateLimit";
import { z } from "zod";

type Ranked = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  portion: string;
  source: string;
  dataQualityScore: number;
  score: number;
};

const cache = new Map<string, { expires: number; results: Ranked[] }>();
const CACHE_TTL_MS = 1000 * 60 * 60;

const searchSchema = z.object({ q: z.string().min(2), limit: z.number().int().min(1).max(50).default(20) });

function norm(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function detectIntent(q: string): "ingredient" | "dish" | "branded" {
  const s = q.trim();
  if (/\b(inc|llc|Â®|â„¢)\b|[A-Z]{3,}/.test(s)) return "branded";
  if (/\b(curry|pizza|burger|biryani|stew|sandwich|pasta|taco)\b/i.test(s)) return "dish";
  if (s.split(/\s+/).length <= 2) return "ingredient";
  return "dish";
}

function rank(items: Ranked[], query: string): Ranked[] {
  const q = norm(query);
  const intent = detectIntent(query);
  for (const it of items) {
    const n = norm(it.name);
    let s = it.dataQualityScore * 8;
    if (n === q) s += 20;
    else if (n.startsWith(q)) s += 10;
    else if (n.includes(q)) s += 5;
    if (intent === "ingredient" && (it.source === "usda_import" || it.source === "usda_live")) s += 5;
    if (intent === "dish" && (it.source === "ifct" || it.source === "custom")) s += 3;
    it.score = s;
  }
  return items.sort((a, b) => b.score - a.score);
}

function diversify(items: Ranked[], limit: number): Ranked[] {
  const buckets = new Map<string, Ranked[]>();
  items.forEach((i) => {
    const k = i.source || "unknown";
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(i);
  });
  const keys = [...buckets.keys()];
  const out: Ranked[] = [];
  let idx = 0;
  while (out.length < limit && keys.length) {
    const key = keys[idx % keys.length];
    const arr = buckets.get(key)!;
    if (!arr.length) {
      keys.splice(keys.indexOf(key), 1);
      idx = 0;
      continue;
    }
    out.push(arr.shift()!);
    idx++;
  }
  return out;
}

async function queryFirestoreFoods(q: string, limit: number): Promise<Ranked[]> {
  const search = norm(q);
  const snap = await firestore.collection("foods").limit(120).get();
  const all: Array<Record<string, unknown>> = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as Record<string, unknown>);
  const filtered = all.filter((f: Record<string, unknown>) => norm(String(f.name || "")).includes(search));
  return filtered.slice(0, limit).map((f: Record<string, unknown>) => ({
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

async function queryUsdaConditional(q: string, localHits: number): Promise<Ranked[]> {
  const apiKey = process.env.USDA_API_KEY || "";
  if (!apiKey) return [];
  if (localHits >= 8 && q.length < 10) return [];

  const ck = `${norm(q)}::10`;
  const now = Date.now();
  const c = cache.get(ck);
  if (c && c.expires > now) return c.results;

  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(q)}&pageSize=10&dataType=Foundation,SR%20Legacy&api_key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = (await res.json()) as { foods?: Array<Record<string, unknown>> };
  const foods = data.foods || [];
  const rows = foods
    .map((food) => {
      const nutrients = (food.foodNutrients as Array<Record<string, unknown>>) || [];
      const getN = (id: number) => {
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
      } as Ranked;
    })
    .filter((r) => r.calories > 0);

  cache.set(ck, { expires: now + CACHE_TTL_MS, results: rows });
  return rows;
}

export const foodSearch = onCall(async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::food`);
  const body = parseBody(searchSchema, req.data ?? {});

  const fromStore = await queryFirestoreFoods(body.q, Math.max(20, body.limit ?? 20));
  const fromUsda = await queryUsdaConditional(body.q, fromStore.length);

  const map = new Map<string, Ranked>();
  [...fromStore, ...fromUsda].forEach((r) => {
    if (!map.has(r.id)) map.set(r.id, r);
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

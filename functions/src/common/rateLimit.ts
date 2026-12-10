import { HttpsError } from "firebase-functions/v2/https";

const hits = new Map<string, { count: number; resetAt: number }>();

export function enforceRateLimit(key: string) {
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000);
  const max = Number(process.env.RATE_LIMIT_MAX || 60);
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now > entry.resetAt) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > max) {
    throw new HttpsError("resource-exhausted", "RATE_LIMIT");
  }
}
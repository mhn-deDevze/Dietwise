import { HttpsError } from "firebase-functions/v2/https";
import type { ZodSchema } from "zod";

export function parseBody<T>(schema: ZodSchema<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new HttpsError("invalid-argument", "Validation failed", parsed.error.flatten());
  }
  return parsed.data;
}
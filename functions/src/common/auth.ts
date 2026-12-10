import { HttpsError } from "firebase-functions/v2/https";

export function requireAuthUid(auth: { uid?: string } | undefined): string {
  const uid = auth?.uid;
  if (!uid) {
    throw new HttpsError("unauthenticated", "Authentication required");
  }
  return uid;
}
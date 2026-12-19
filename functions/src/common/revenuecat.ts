import { HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";

/**
 * RevenueCat *secret* API key (sk_…). Never ship this to the client.
 * Production: `firebase functions:secrets:set REVENUECAT_SECRET_API_KEY`
 * Emulator: set REVENUECAT_SECRET_API_KEY in functions/.env
 */
export const revenueCatSecretKey = defineSecret("REVENUECAT_SECRET_API_KEY");

type RcNonSubscriptionTx = {
  id?: string;
  store_transaction_id?: string;
  purchase_date?: string;
  store?: string;
  is_sandbox?: boolean;
};

type RcEntitlement = {
  expires_date?: string | null;
  grace_period_expires_date?: string | null;
  product_identifier?: string;
};

export type RcSubscriber = {
  entitlements?: Record<string, RcEntitlement>;
  non_subscriptions?: Record<string, RcNonSubscriptionTx[]>;
};

function secretValue(): string {
  let key = "";
  try {
    key = revenueCatSecretKey.value();
  } catch {
    key = "";
  }
  return key || process.env.REVENUECAT_SECRET_API_KEY || "";
}

/** Fetches the RevenueCat subscriber whose app user ID is the Firebase uid. */
export async function fetchSubscriber(uid: string): Promise<RcSubscriber> {
  const apiKey = secretValue();
  if (!apiKey) throw new HttpsError("failed-precondition", "REVENUECAT_NOT_CONFIGURED");

  const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
  });
  if (!res.ok) {
    throw new HttpsError("unavailable", `RevenueCat lookup failed (${res.status})`);
  }
  const json = (await res.json()) as { subscriber?: RcSubscriber };
  return json.subscriber ?? {};
}

export function hasActiveEntitlement(sub: RcSubscriber, entitlementId: string, now = Date.now()): boolean {
  const ent = sub.entitlements?.[entitlementId];
  if (!ent) return false;
  const exp = ent.grace_period_expires_date || ent.expires_date;
  if (!exp) return true; // lifetime / non-expiring
  return new Date(exp).getTime() > now;
}

/**
 * Finds a consumable purchase owned by this subscriber. Matches either RevenueCat's
 * transaction id or the store's transaction id. Returns the canonical id to dedupe on.
 */
export function findNonSubscriptionTx(
  sub: RcSubscriber,
  productId: string,
  transactionId: string
): { canonicalId: string } | null {
  const txs = sub.non_subscriptions?.[productId] ?? [];
  for (const tx of txs) {
    if (tx.id === transactionId || tx.store_transaction_id === transactionId) {
      return { canonicalId: tx.id || tx.store_transaction_id || transactionId };
    }
  }
  return null;
}

/**
 * Deletes the RevenueCat customer record for this uid (data-deletion requests).
 * This does NOT cancel an App Store / Play subscription: only the user can, in their store account.
 * Best effort: returns false when the key is missing or the call fails.
 */
export async function deleteSubscriber(uid: string): Promise<boolean> {
  const apiKey = secretValue();
  if (!apiKey) return false;
  try {
    const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

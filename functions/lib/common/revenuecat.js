"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.revenueCatSecretKey = void 0;
exports.fetchSubscriber = fetchSubscriber;
exports.hasActiveEntitlement = hasActiveEntitlement;
exports.findNonSubscriptionTx = findNonSubscriptionTx;
exports.deleteSubscriber = deleteSubscriber;
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
/**
 * RevenueCat *secret* API key (sk_…). Never ship this to the client.
 * Production: `firebase functions:secrets:set REVENUECAT_SECRET_API_KEY`
 * Emulator: set REVENUECAT_SECRET_API_KEY in functions/.env
 */
exports.revenueCatSecretKey = (0, params_1.defineSecret)("REVENUECAT_SECRET_API_KEY");
function secretValue() {
    let key = "";
    try {
        key = exports.revenueCatSecretKey.value();
    }
    catch {
        key = "";
    }
    return key || process.env.REVENUECAT_SECRET_API_KEY || "";
}
/** Fetches the RevenueCat subscriber whose app user ID is the Firebase uid. */
async function fetchSubscriber(uid) {
    const apiKey = secretValue();
    if (!apiKey)
        throw new https_1.HttpsError("failed-precondition", "REVENUECAT_NOT_CONFIGURED");
    const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    });
    if (!res.ok) {
        throw new https_1.HttpsError("unavailable", `RevenueCat lookup failed (${res.status})`);
    }
    const json = (await res.json());
    return json.subscriber ?? {};
}
function hasActiveEntitlement(sub, entitlementId, now = Date.now()) {
    const ent = sub.entitlements?.[entitlementId];
    if (!ent)
        return false;
    const exp = ent.grace_period_expires_date || ent.expires_date;
    if (!exp)
        return true; // lifetime / non-expiring
    return new Date(exp).getTime() > now;
}
/**
 * Finds a consumable purchase owned by this subscriber. Matches either RevenueCat's
 * transaction id or the store's transaction id. Returns the canonical id to dedupe on.
 */
function findNonSubscriptionTx(sub, productId, transactionId) {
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
async function deleteSubscriber(uid) {
    const apiKey = secretValue();
    if (!apiKey)
        return false;
    try {
        const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${apiKey}` },
        });
        return res.ok || res.status === 404;
    }
    catch {
        return false;
    }
}

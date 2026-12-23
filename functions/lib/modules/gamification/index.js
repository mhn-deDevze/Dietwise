"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncPremiumStatus = exports.applyCoinPurchase = exports.applyStreakAfterMealLog = exports.consumeAiScanCoins = exports.buyStreakFreeze = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_1 = require("../../common/firebase");
const auth_1 = require("../../common/auth");
const zod_1 = require("zod");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const revenuecat_1 = require("../../common/revenuecat");
const AI_SCAN_COST = 3;
const FREEZE_COST = 15;
const MAX_FREEZES = 2;
function profileRef(uid) {
    return firebase_1.firestore.doc(`users/${uid}`);
}
function isoDate(d = new Date()) {
    return d.toISOString().slice(0, 10);
}
function tierFromDays(days) {
    if (days >= 100)
        return "diamond";
    if (days >= 30)
        return "gold";
    if (days >= 14)
        return "silver";
    if (days >= 7)
        return "bronze";
    return "ember";
}
function dailyRate(days) {
    if (days >= 100)
        return 4;
    if (days >= 30)
        return 3;
    if (days >= 7)
        return 2;
    return 1;
}
function milestone(days) {
    if (days === 7)
        return { tier: "Bronze", coins: 5, freezes: 0 };
    if (days === 14)
        return { tier: "Silver", coins: 10, freezes: 0 };
    if (days === 30)
        return { tier: "Gold", coins: 25, freezes: 1 };
    if (days === 60)
        return { tier: "Gold", coins: 30, freezes: 1 };
    if (days === 100)
        return { tier: "Diamond", coins: 50, freezes: 2 };
    if (days === 365)
        return { tier: "Diamond", coins: 100, freezes: 2 };
    return null;
}
exports.buyStreakFreeze = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::gamification`);
    const ref = profileRef(uid);
    return firebase_1.firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists)
            throw new https_1.HttpsError("not-found", "Profile not found");
        const p = snap.data();
        const nutriCoins = Number(p.nutriCoins || 0);
        const streakFreezes = Number(p.streakFreezes || 0);
        if (streakFreezes >= MAX_FREEZES) {
            throw new https_1.HttpsError("failed-precondition", "Maximum streak freezes reached");
        }
        if (nutriCoins < FREEZE_COST) {
            throw new https_1.HttpsError("failed-precondition", "Not enough NutriCoins");
        }
        tx.update(ref, {
            nutriCoins: nutriCoins - FREEZE_COST,
            streakFreezes: streakFreezes + 1,
            version: Number(p.version || 0) + 1,
            updatedAt: new Date().toISOString(),
        });
        return { nutriCoins: nutriCoins - FREEZE_COST, streakFreezes: streakFreezes + 1 };
    });
});
const consumeSchema = zod_1.z.object({ reason: zod_1.z.enum(["image", "text", "barcode", "audio"]).optional() });
exports.consumeAiScanCoins = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::gamification`);
    (0, validation_1.parseBody)(consumeSchema, req.data ?? {});
    const ref = profileRef(uid);
    return firebase_1.firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists)
            throw new https_1.HttpsError("not-found", "Profile not found");
        const p = snap.data();
        const isPremium = Boolean(p.isPremium);
        const coins = Number(p.nutriCoins || 0);
        if (isPremium)
            return { deducted: false, nutriCoins: coins };
        if (coins < AI_SCAN_COST) {
            throw new https_1.HttpsError("failed-precondition", "INSUFFICIENT_COINS");
        }
        tx.update(ref, {
            nutriCoins: coins - AI_SCAN_COST,
            version: Number(p.version || 0) + 1,
            updatedAt: new Date().toISOString(),
        });
        return { deducted: true, nutriCoins: coins - AI_SCAN_COST };
    });
});
const streakSchema = zod_1.z.object({ loggedAt: zod_1.z.string().optional() });
exports.applyStreakAfterMealLog = (0, https_1.onCall)(async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::gamification`);
    (0, validation_1.parseBody)(streakSchema, req.data ?? {});
    const ref = profileRef(uid);
    return firebase_1.firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists)
            throw new https_1.HttpsError("not-found", "Profile not found");
        const p = snap.data();
        const today = isoDate();
        const lastLogDate = String(p.lastLogDate || "");
        let streakDays = Number(p.streakDays || 0);
        let streakFreezes = Number(p.streakFreezes || 0);
        let nutriCoins = Number(p.nutriCoins || 0);
        if (lastLogDate === today) {
            return { streakDays, nutriCoins, streakFreezes, streakTier: String(p.streakTier || "ember") };
        }
        if (!lastLogDate)
            streakDays = 1;
        else {
            const last = new Date(`${lastLogDate}T12:00:00.000Z`);
            const cur = new Date(`${today}T12:00:00.000Z`);
            const diffDays = Math.round(Math.abs(cur.getTime() - last.getTime()) / 86400000);
            if (diffDays === 1)
                streakDays += 1;
            else if (diffDays > 1) {
                if (streakFreezes > 0) {
                    streakFreezes -= 1;
                    streakDays += 1;
                }
                else
                    streakDays = 1;
            }
        }
        const tier = tierFromDays(streakDays);
        nutriCoins += dailyRate(streakDays);
        const m = milestone(streakDays);
        let milestoneAlert = null;
        if (m) {
            nutriCoins += m.coins;
            streakFreezes = Math.min(MAX_FREEZES, streakFreezes + m.freezes);
            milestoneAlert = m;
        }
        tx.update(ref, {
            streakDays,
            lastLogDate: today,
            streakTier: tier,
            streakFreezes,
            nutriCoins,
            milestoneAlert,
            version: Number(p.version || 0) + 1,
            updatedAt: new Date().toISOString(),
        });
        return { streakDays, streakTier: tier, streakFreezes, nutriCoins, milestoneAlert };
    });
});
const coinPurchaseSchema = zod_1.z.object({
    transactionId: zod_1.z.string().min(3).max(255),
    productId: zod_1.z.string().min(3).max(255),
});
/** RevenueCat product IDs — override via RC_COINS_* env if they change. */
const DEFAULT_COIN_PRODUCTS = {
    "com.dietwise.wisecoins.25": 25,
    "com.dietwise.wisecoins.65": 65,
    "com.dietwise.wisecoins.175": 175,
    prod16d2a1f781: 25,
    prodeda41cd525: 65,
    prod0fb80192b0: 175,
};
function buildCoinProductMap() {
    const map = { ...DEFAULT_COIN_PRODUCTS };
    const pairs = [
        [process.env.RC_COINS_25_PRODUCT_ID, 25],
        [process.env.RC_COINS_65_PRODUCT_ID, 65],
        [process.env.RC_COINS_175_PRODUCT_ID, 175],
    ];
    for (const [id, amount] of pairs) {
        const key = id?.trim();
        if (key)
            map[key] = amount;
    }
    return map;
}
function coinsFromProduct(productId) {
    return buildCoinProductMap()[productId] ?? 0;
}
const rcCallableOptions = { secrets: [revenuecat_1.revenueCatSecretKey] };
/**
 * Credits coins for a consumable IAP. The purchase is verified with RevenueCat's REST API
 * (app user ID = Firebase uid), so a client cannot mint coins with a made-up transaction.
 */
exports.applyCoinPurchase = (0, https_1.onCall)(rcCallableOptions, async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::gamification`);
    const body = (0, validation_1.parseBody)(coinPurchaseSchema, req.data);
    const amount = coinsFromProduct(body.productId);
    if (amount <= 0) {
        throw new https_1.HttpsError("invalid-argument", "Unsupported coin product");
    }
    const subscriber = await (0, revenuecat_1.fetchSubscriber)(uid);
    const verified = (0, revenuecat_1.findNonSubscriptionTx)(subscriber, body.productId, body.transactionId);
    if (!verified) {
        throw new https_1.HttpsError("permission-denied", "Purchase not found for this account");
    }
    const pRef = profileRef(uid);
    // Doc IDs cannot contain "/" — encode the canonical RevenueCat id.
    const txRef = firebase_1.firestore.doc(`users/${uid}/iap_transactions/${encodeURIComponent(verified.canonicalId)}`);
    return firebase_1.firestore.runTransaction(async (tx) => {
        const txSnap = await tx.get(txRef);
        const pSnap = await tx.get(pRef);
        if (!pSnap.exists)
            throw new https_1.HttpsError("not-found", "Profile not found");
        const p = pSnap.data();
        const currentCoins = Number(p.nutriCoins || 0);
        if (txSnap.exists) {
            return { nutriCoins: currentCoins, applied: false };
        }
        tx.set(txRef, {
            productId: body.productId,
            amount,
            createdAt: new Date().toISOString(),
        });
        tx.update(pRef, {
            nutriCoins: currentCoins + amount,
            version: Number(p.version || 0) + 1,
            updatedAt: new Date().toISOString(),
        });
        return { nutriCoins: currentCoins + amount, applied: true };
    });
});
const premiumSchema = zod_1.z.object({}).passthrough();
const PRO_ENTITLEMENT = (process.env.RC_ENTITLEMENT_PRO || "nutrisnap Premium").trim();
/** Sets isPremium from RevenueCat's server-side view of the user's entitlements. */
exports.syncPremiumStatus = (0, https_1.onCall)(rcCallableOptions, async (req) => {
    const uid = (0, auth_1.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::gamification`);
    (0, validation_1.parseBody)(premiumSchema, req.data ?? {});
    const subscriber = await (0, revenuecat_1.fetchSubscriber)(uid);
    const isPremium = (0, revenuecat_1.hasActiveEntitlement)(subscriber, PRO_ENTITLEMENT);
    await profileRef(uid).set({ isPremium, updatedAt: new Date().toISOString() }, { merge: true });
    return { isPremium };
});

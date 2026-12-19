"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteAccount = void 0;
const https_1 = require("firebase-functions/v2/https");
const auth_1 = require("firebase-admin/auth");
const firebase_functions_1 = require("firebase-functions");
const zod_1 = require("zod");
const firebase_1 = require("../../common/firebase");
const auth_2 = require("../../common/auth");
const validation_1 = require("../../common/validation");
const rateLimit_1 = require("../../common/rateLimit");
const revenuecat_1 = require("../../common/revenuecat");
// The client must send this exact word, so a stray call cannot wipe an account.
const deleteSchema = zod_1.z.object({ confirm: zod_1.z.literal("DELETE") });
/**
 * Permanently deletes the signed-in user's account and data
 * (App Store guideline 5.1.1(v), Google Play account deletion policy):
 * every document under users/{uid}, their AI result reports, the RevenueCat
 * customer, and the Auth user.
 */
exports.deleteAccount = (0, https_1.onCall)({ secrets: [revenuecat_1.revenueCatSecretKey], timeoutSeconds: 120 }, async (req) => {
    const uid = (0, auth_2.requireAuthUid)(req.auth);
    (0, rateLimit_1.enforceRateLimit)(`${uid}::account`);
    (0, validation_1.parseBody)(deleteSchema, req.data);
    try {
        await firebase_1.firestore.recursiveDelete(firebase_1.firestore.doc(`users/${uid}`));
        // AI result reports live outside users/{uid}; remove this user's too.
        const reports = await firebase_1.firestore.collection("ai_reports").where("uid", "==", uid).get();
        if (!reports.empty) {
            const batch = firebase_1.firestore.batch();
            reports.docs.forEach((d) => batch.delete(d.ref));
            await batch.commit();
        }
    }
    catch (e) {
        firebase_functions_1.logger.error("deleteAccount: Firestore delete failed", { uid, error: String(e) });
        throw new https_1.HttpsError("internal", "Could not delete your data. Please try again.");
    }
    const revenueCatDeleted = await (0, revenuecat_1.deleteSubscriber)(uid);
    if (!revenueCatDeleted)
        firebase_functions_1.logger.warn("deleteAccount: RevenueCat customer not deleted", { uid });
    try {
        await (0, auth_1.getAuth)().deleteUser(uid);
    }
    catch (e) {
        const code = e?.code;
        if (code !== "auth/user-not-found") {
            firebase_functions_1.logger.error("deleteAccount: Auth delete failed", { uid, error: String(e) });
            throw new https_1.HttpsError("internal", "Your data was deleted, but signing you out of the account failed. Please try again.");
        }
    }
    firebase_functions_1.logger.info("deleteAccount: completed", { uid, revenueCatDeleted });
    return { deleted: true };
});

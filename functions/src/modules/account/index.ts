import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getAuth } from "firebase-admin/auth";
import { logger } from "firebase-functions";
import { z } from "zod";
import { firestore } from "../../common/firebase";
import { requireAuthUid } from "../../common/auth";
import { parseBody } from "../../common/validation";
import { enforceRateLimit } from "../../common/rateLimit";
import { deleteSubscriber, revenueCatSecretKey } from "../../common/revenuecat";

// The client must send this exact word, so a stray call cannot wipe an account.
const deleteSchema = z.object({ confirm: z.literal("DELETE") });

/**
 * Permanently deletes the signed-in user's account and data
 * (App Store guideline 5.1.1(v), Google Play account deletion policy):
 * every document under users/{uid}, their AI result reports, the RevenueCat
 * customer, and the Auth user.
 */
export const deleteAccount = onCall({ secrets: [revenueCatSecretKey], timeoutSeconds: 120 }, async (req) => {
  const uid = requireAuthUid(req.auth);
  enforceRateLimit(`${uid}::account`);
  parseBody(deleteSchema, req.data);

  try {
    await firestore.recursiveDelete(firestore.doc(`users/${uid}`));
    // AI result reports live outside users/{uid}; remove this user's too.
    const reports = await firestore.collection("ai_reports").where("uid", "==", uid).get();
    if (!reports.empty) {
      const batch = firestore.batch();
      reports.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (e) {
    logger.error("deleteAccount: Firestore delete failed", { uid, error: String(e) });
    throw new HttpsError("internal", "Could not delete your data. Please try again.");
  }

  const revenueCatDeleted = await deleteSubscriber(uid);
  if (!revenueCatDeleted) logger.warn("deleteAccount: RevenueCat customer not deleted", { uid });

  try {
    await getAuth().deleteUser(uid);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code !== "auth/user-not-found") {
      logger.error("deleteAccount: Auth delete failed", { uid, error: String(e) });
      throw new HttpsError("internal", "Your data was deleted, but signing you out of the account failed. Please try again.");
    }
  }

  logger.info("deleteAccount: completed", { uid, revenueCatDeleted });
  return { deleted: true };
});

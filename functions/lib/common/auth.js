"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuthUid = requireAuthUid;
const https_1 = require("firebase-functions/v2/https");
function requireAuthUid(auth) {
    const uid = auth?.uid;
    if (!uid) {
        throw new https_1.HttpsError("unauthenticated", "Authentication required");
    }
    return uid;
}

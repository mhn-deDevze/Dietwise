"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enforceRateLimit = enforceRateLimit;
const https_1 = require("firebase-functions/v2/https");
const hits = new Map();
function enforceRateLimit(key) {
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
        throw new https_1.HttpsError("resource-exhausted", "RATE_LIMIT");
    }
}

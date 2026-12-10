"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseBody = parseBody;
const https_1 = require("firebase-functions/v2/https");
function parseBody(schema, body) {
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
        throw new https_1.HttpsError("invalid-argument", "Validation failed", parsed.error.flatten());
    }
    return parsed.data;
}

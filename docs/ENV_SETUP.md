# NutriSnap — environment setup checklist

Restart Metro after changing root `.env`: `npx expo start -c`

## Done (you already have these)

- [x] Firebase (`EXPO_PUBLIC_FIREBASE_*`)
- [x] Legal URLs (Netlify privacy + terms)
- [x] Google Sign-In (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`)
- [x] RevenueCat test key + entitlement + monthly/yearly product IDs

## Still required

### 1. RevenueCat platform keys (real device builds)

| Variable | Where to get it |
|----------|-----------------|
| `EXPO_PUBLIC_RC_APPLE_API_KEY` | [RevenueCat](https://app.revenuecat.com) → Project → **API keys** → **Apple** public key (`appl_…`) |
| `EXPO_PUBLIC_RC_GOOGLE_API_KEY` | Same page → **Google** public key (`goog_…`) |

- **iOS** builds use `RC_APPLE_API_KEY` (falls back to `RC_API_KEY` if empty).
- **Android** builds use `RC_GOOGLE_API_KEY` (falls back to `RC_API_KEY`).
- Your `test_…` key is fine for RevenueCat **Test Store** only.

### 2. Coin pack product IDs (NutriCoin shop)

Create **three consumables** in App Store Connect / Google Play, add them in RevenueCat → **Products**, attach to your **current Offering**.

Copy each product’s **identifier** (same style as `prodf668026cd0`) into `.env`:

```env
EXPO_PUBLIC_RC_COINS_25_PRODUCT_ID=<your 25-coin product id>
EXPO_PUBLIC_RC_COINS_65_PRODUCT_ID=<your 65-coin product id>
EXPO_PUBLIC_RC_COINS_175_PRODUCT_ID=<your 175-coin product id>
```

Also set the same IDs in `functions/.env` as `RC_COINS_*` (or Cloud Functions env in production) so `applyCoinPurchase` credits the right amount. Run `node scripts/verify-revenuecat.mjs` to validate.

### 3. OpenAI (AI food scans) — server only

**Never** put OpenAI in root `.env` with `EXPO_PUBLIC_`.

**Local emulator** — edit `functions/.env`:

```env
OPENAI_API_KEY_LOCAL=sk-proj-...
```

**Production** — from project root:

```bash
cd functions
firebase login
firebase use nutrisnap-246e1
firebase functions:secrets:set OPENAI_API_KEY
firebase deploy --only functions
```

### 3b. RevenueCat secret key (purchase verification) — server only

Coin purchases and Premium status are verified server-side against RevenueCat, so the
client can't grant itself coins or Premium. This needs RevenueCat's **secret** key
(Project → API keys → *Secret API keys*, starts with `sk_`). **Never** prefix it with `EXPO_PUBLIC_`.

**Local emulator** — in `functions/.env`:

```env
REVENUECAT_SECRET_API_KEY=sk_...
RC_ENTITLEMENT_PRO=nutrisnap Premium
```

**Production:**

```bash
firebase functions:secrets:set REVENUECAT_SECRET_API_KEY
firebase deploy --only functions,firestore:rules
```

The RevenueCat app user ID must be the Firebase uid (the app already calls `Purchases.logIn(uid)`).

### 4. Optional

| Variable | Purpose |
|----------|---------|
| `USDA_API_KEY` in `functions/.env` | Better food search fallback |
| `EXPO_PUBLIC_USE_FUNCTIONS_EMULATOR=true` | Local functions only |
| `EXPO_PUBLIC_FUNCTIONS_EMULATOR_HOST` | Phone → PC emulator IP |

## Verify

```powershell
.\scripts\check-env.ps1
```

## Store console URLs (same as app)

- Privacy: https://nutrisnap-privacy.netlify.app/
- Terms: https://nutrisnap-terms.netlify.app/

## RevenueCat entitlement

Must match exactly: `nutrisnap Premium` (space included).

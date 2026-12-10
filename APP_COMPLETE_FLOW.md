# NutriSnap Complete App Flow and Module Context

## 1) Product Vision

NutriSnap is a nutrition tracking app focused on:
- fast meal logging (camera, text, barcode, manual entry),
- AI-assisted macro estimation,
- daily/weekly progress visibility,
- hydration and fasting tracking,
- streak/coins gamification,
- premium monetization via RevenueCat.

Primary user outcome: make food and health tracking fast enough to do every day.

---

## 2) High-Level Architecture

- **Frontend**: Expo Router + React Native + Zustand store.
- **Backend**: Firebase Auth + Firestore + Firebase Callable Functions (Gen2).
- **Monetization**: RevenueCat SDK + RevenueCat UI (paywall, customer center).
- **AI**: OpenAI via backend callable functions.

Main layers:
- `app/*` -> screens and navigation flows
- `src/components/*` -> reusable UI modules
- `src/store/useStore.ts` -> local app state + actions
- `src/services/*` -> domain services (auth, db, ai, food search, revenuecat, callables)
- `functions/src/modules/*` -> backend callable modules

---

## 3) Navigation and App Lifecycle

### Root layout
File: `app/_layout.tsx`

Lifecycle:
1. Initializes RevenueCat (`initRevenueCat()`).
2. Subscribes to Firebase auth state (`onAuthChange()`).
3. If logged in:
   - sets UID and authenticated flag in store,
   - logs in RevenueCat (`loginRevenueCat(uid)`),
   - syncs entitlement (`syncPremiumFromRevenueCat(uid)`),
   - loads user data (`loadUserData(uid)`).
4. If logged out:
   - logs out RevenueCat,
   - clears store.

### Tab layout
File: `app/(tabs)/_layout.tsx`

Tabs:
- Home (`index`)
- Scan (`scan`)
- History (`history`)
- Profile (`profile`)

Guards:
- Not authenticated -> redirect `/login`
- Not onboarded -> redirect `/onboarding`

---

## 4) Screen-by-Screen Flow (Buttons + Handlers)

## Auth and onboarding

### `app/login.tsx`
Core actions:
- `handleLogin()` -> `logIn()` -> store auth set -> `loadUserData()` -> route:
  - onboarded -> `/(tabs)`
  - not onboarded -> `/onboarding`
- `handleForgotPassword()` -> `resetPassword(email)`
- Google login button currently shows informational alert (not configured)
- Navigation:
  - back button -> `router.back()`
  - signup link -> `/signup`

Validation:
- non-empty fields
- email format validation
- typed auth error handling via `AuthError`

### `app/signup.tsx`
Core actions:
- `handleSignUp()` -> `signUp(email, password, name)` -> auth flags -> `/onboarding`
- Google sign-up currently informational alert
- Navigation:
  - back button -> `router.back()`
  - login link -> `/login`

Validation:
- required fields
- display name format
- email format
- password strength and confirmation match

### `app/onboarding.tsx`
Core actions:
- multi-step onboarding (goal, gender, activity, medical conditions, etc.)
- `handleNext()`, `handleBack()`, `handleSkip()`, `handleFinish()`
- `handleFinish()` updates profile and routes to `/(tabs)`

---

## Main app screens

### `app/(tabs)/index.tsx` (Home)
Primary dashboard:
- calorie ring / macros summary
- streak + coins status
- quick cards (water, fasting, etc.)
- recent foods / CTA actions

Major buttons:
- avatar -> `/profile`
- coins / shop related actions -> `/shop`
- log meal -> `/(tabs)/scan`
- water card action -> `/water`
- fasting action:
  - premium user -> `/fasting`
  - free user -> `/paywall`
- various modal actions route to `/shop` or `/paywall`

### `app/(tabs)/scan.tsx` (Meal input hub)
Modes:
- search
- camera/image
- text
- barcode

Key handlers:
- `handleSearch()`
- `handleSelectSearchResult()`
- `handleCapture()`
- `handlePickImage()`
- `handleAnalyzeImage()`
- `handleAnalyzeText()`
- `handleBarcodeScanned()`
- `handleModeSwitch()`

Successful scan/search sets scan results and routes to `/food-detail`.
Coin insufficiency path prompts route to `/shop`.

### `app/food-detail.tsx`
Purpose:
- edit scanned/manual foods,
- set meal type,
- save meal to backend/store.

Key handlers:
- `handleSaveMeal()`
- `handleRemoveFood()`
- `handleUpdateFood()`
- `handleAddManual()`
- `handleAddFromCamera()`
- `handleGenerateMacros()`

Buttons:
- back
- meal type pills
- edit/remove per food
- add item options
- save meal

### `app/(tabs)/history.tsx`
Purpose:
- meal history list
- expandable meal cards
- delete meal from backend/store
- chart views

Key handlers:
- `toggleExpand(meal.id)`
- `confirmDelete(meal)`

### `app/(tabs)/profile.tsx`
Purpose:
- editable user profile fields
- language/units/goals settings
- reminders toggles
- weight logging
- premium and shop access
- logout

Key handlers:
- `handleLogout()`
- `handleExportHistory()` (premium gated)
- profile edit handlers:
  - `handleEditName`, `handleEditCalories`, `handleEditWeight`,
    `handleEditHeight`, `handleEditDOB`, `handleEditActivity`,
    `handleEditRestrictions`, `handleEditGoal`, `handleEditLanguage`,
    `handleEditUnits`, `handleEditWaterGoal`
- reminders:
  - `handleToggleMealReminder()`
  - `handleToggleWaterReminder()`
- `handleLogWeight()`
- `handleBuyFreeze()` -> `/shop`

### `app/water.tsx`
Purpose:
- detailed hydration tracking screen

Key handlers:
- `handleAdd(ml)`
- back navigation

### `app/fasting.tsx`
Purpose:
- detailed fasting workflow

Key actions:
- choose fasting plan hours
- start/end fast
- free users prompted to `/paywall`

### `app/shop.tsx`
Purpose:
- coin economy and freeze purchases

Key handlers:
- `handleBuyFreeze()`
- `handleBuyCoins(amount, price)` (RevenueCat non-consumable mapping + backend coin apply)

Navigation:
- back
- upgrade CTA -> `/paywall`

### `app/paywall.tsx`
Purpose:
- premium conversion screen (monthly/yearly only)
- restore purchases
- native RevenueCat paywall open
- customer center open

Key handlers:
- `handleSubscribe()`
- `handleRestore()`
- `handleNativePaywall()`
- `handleCustomerCenter()`
- legal links (terms/privacy)

---

## 5) Component Module Catalog (UI Behavior)

Exports from `src/components/index.ts`:
- `CalorieRing` -> calories consumed vs goal visualization
- `MacroBar` -> macro breakdown bars
- `MealCard` -> meal item card
- `Button` -> reusable button (loading/variant support)
- `AdBanner` -> ad/up-sell unit (with paywall CTA)
- `WaterTracker` -> hydration ring + quick add UX
- `WeeklyChart` -> weekly summary visual
- `WeightChart` -> weight trend chart
- `WaterChart` -> water trend chart
- `RecentFoods` -> quick reuse foods
- `AiInsights` -> daily insight text + dismiss
- `FastingTimer` -> fasting timer ring + action
- `FastingChart` -> fasting history chart
- `TimeRangePills` -> timeframe selector pills

Other notable components:
- `WaterLimitModal` -> hydration overflow warning
- `FastingIcons`, `BigBottleIcon` -> visual assets/helpers

---

## 6) Frontend Service Layer (Functions and Responsibilities)

## `src/services/auth.ts`
- `signUp(email, password, name)`
- `logIn(email, password)`
- `logOut()`
- `resetPassword(email)`
- `onAuthChange(callback)`
- `restoreSession()`
- `AuthError` for typed auth error states

Responsibility:
- normalize/validate auth inputs,
- Firebase Auth calls,
- profile bootstrap during signup.

## `src/services/functionsClient.ts`
- `callFn<TReq, TRes>(name, data)`

Responsibility:
- centralized callable invocation,
- optional emulator wiring in dev,
- transient retry for retryable callable errors.

## `src/services/db.ts`
Core profile/meal/summary/health APIs:
- `saveProfile`, `getProfile`, `getProfileFull`
- `saveMeal`, `deleteMeal`, `getTodaysMeals`, `getMealsByDateRange`, `getAllMeals`
- `saveDailyGoal`, `getDailyGoal`
- `getDailySummary`, `getWeeklySummary`
- `purchaseStreakFreeze`, `applyCoinPurchase`
- `saveWaterLog`, `saveWeightLog`, `saveFastingLog`, `fetchHealthHistory`

Responsibility:
- app data IO abstraction,
- callable-first strategy with firestore fallbacks,
- payload/date/number guard validation.

## `src/services/ai.ts`
- `analyzeMealText`
- `analyzeMealImage`
- `analyzeMealBarcode`
- `transcribeAndAnalyzeAudio` → `aiScanAudio` (Whisper transcription, then same meal JSON flow as text)
- `generateDailyInsights` → `generateDailyInsight` (premium; falls back to mock on error / `USE_MOCK`)
- `AIError` typed failure mapping

## `src/services/foodSearch.ts`
- `searchFoods(query)` callable + fallback
- `searchFoodsLocal(query)` local DB search

## `src/services/revenuecat.ts`
- config/init:
  - `revenueCatConfigured`
  - `initRevenueCat`
  - `loginRevenueCat`
  - `logoutRevenueCat`
- entitlement and customer:
  - `syncPremiumFromRevenueCat`
  - `entitlementId`
  - `getCustomerInfo`
  - `isPremiumEntitlementActive`
- offerings/purchase:
  - `getCurrentOffering`
  - `getSubscriptionPackages` (monthly/yearly)
  - `purchasePackage`
  - `restoreRevenueCatPurchases`
- UI tools:
  - `presentRevenueCatPaywallIfNeeded`
  - `presentRevenueCatPaywall`
  - `presentCustomerCenter`
- coins sync:
  - `findPackageForCoinAmount`
  - `syncCoinTransactionsToBackend`

---

## 7) Global State Model and Action Flow

File: `src/store/useStore.ts`

State domains:
- auth/session flags
- profile + premium + gamification fields
- meals and summaries
- scan results and confidence
- water, weight, fasting histories
- reminders, insights, favorites/recent

Key async actions:
- `loadUserData(uid?)`
  - profile sync
  - today meals sync
  - weekly summaries sync
  - health history sync
- `syncProfileToDb()`
- `addMeal()` / `removeMeal()`
- `buyStreakFreeze()`

Local utility actions:
- streak update and tier calculations
- water add/reset and logs
- weight log/remove
- fasting start/end/edit
- reminders and insight updates

---

## 8) Backend Callable Modules (Firebase Functions)

Entry: `functions/src/index.ts`

Exported callable surface:
- **Profile**: `updateProfile`, `getProfile`
- **Meal**: `createMeal`, `deleteMeal`, `listMeals`, `getDailySummary`, `getWeeklySummary`
- **Food**: `foodSearch`
- **AI**: `aiScanText`, `aiScanImage`, `aiScanBarcode`, `aiScanAudio`, `generateDailyInsight`
- **Gamification**:
  - `buyStreakFreeze`
  - `consumeAiScanCoins`
  - `refundAiScanCoins`
  - `applyStreakAfterMealLog`
  - `applyCoinPurchase`
- **Health**:
  - `logWater`
  - `logWeight`
  - `logFasting`
  - `getHealthHistory`

Cross-cutting backend controls:
- auth required (`requireAuthUid`)
- payload validation via Zod (`parseBody`)
- per-user rate limiting (`enforceRateLimit`)

---

## 9) Data and Business Rules Summary

- **Profile** stored at `users/{uid}`.
- **Meals** at `users/{uid}/meals/{mealId}`.
- **Health logs** at:
  - `users/{uid}/water/{date}`
  - `users/{uid}/weight/{date}`
  - `users/{uid}/fasts/{date}`
- **IAP transaction dedupe** at `users/{uid}/iap_transactions/{transactionId}`.

Business rules:
- AI scans cost coins for non-premium users.
- Premium users get scans without coin deduction.
- Streak updates happen on meal logging.
- Freeze purchase cost: 15 coins, max 2 freezes.
- Summary queries are daily/weekly over meal `createdAt`.

---

## 10) Revenue and Premium Flow

- RevenueCat keys and entitlement read from env/app extra.
- Entitlement used in app: `nutrisnap Premium`.
- Subscription plans in app: **monthly + yearly** only.
- Purchase/restore triggers:
  - entitlement sync
  - profile `isPremium` update
  - optional backend coin-transaction reconciliation
- Customer Center can be opened from paywall.

---

## 11) Validation and Error Handling Strategy

Frontend:
- input sanitization (`sanitize.ts`)
- auth/form validations (`validation.ts`)
- service-level payload guards (`db.ts`)
- typed errors (`AuthError`, `AIError`)
- safe fallbacks to keep UI usable when callables fail

Backend:
- strict schema parsing with Zod
- explicit `HttpsError` codes
- auth and per-user rate limit checks

---

## 12) Known Current Constraints / Notes

- `aiScanAudio` uses OpenAI Whisper then chat completion; long clips use a 120s function timeout (deploy after code change).
- Web purchase behavior is limited; full purchase flows are native-runtime dependent.
- Firestore rules deployment requires proper IAM permissions in Firebase project.
- Some flows still log sync errors to console for observability (non-fatal).

---

## 13) End-to-End User Journey (Condensed)

1. User signs up/logs in.
2. Onboarding captures goals and preferences.
3. Home dashboard shows calorie/streak/hydration context.
4. User logs food via scan/text/barcode/search.
5. Food detail confirms/edits and saves meal.
6. Backend updates meal + streak + daily/weekly summary basis.
7. User tracks water, fasting, weight over time.
8. If user needs premium features, paywall offers monthly/yearly purchase.
9. RevenueCat entitlement sync unlocks premium features.
10. User can restore and manage subscription from customer center.

---

## 14) Practical “Proper Working” Validation Checklist

- Auth login/signup/reset works with validation errors.
- Onboarding saves profile and sets `isOnboarded`.
- Scan -> food detail -> save meal updates Home/History.
- Daily and weekly summaries load without hard failures.
- Water/weight/fasting logs persist and render in charts.
- Shop coin purchases and freeze purchase flows complete.
- Paywall monthly/yearly purchase and restore update entitlement.
- Customer Center opens and returns cleanly.

---

This file documents the current implementation state from the codebase and should be updated whenever module contracts, routes, or business rules change.

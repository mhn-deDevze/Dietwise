import { config as loadDotenv } from "dotenv";
loadDotenv({ quiet: true });
import { setGlobalOptions } from "firebase-functions/v2";

setGlobalOptions({ region: "us-central1", maxInstances: 10 });

export { buyStreakFreeze, consumeAiScanCoins, applyStreakAfterMealLog, applyCoinPurchase, syncPremiumStatus } from "./modules/gamification";
export { createMeal, deleteMeal, listMeals, getDailySummary, getWeeklySummary } from "./modules/meal";
export { foodSearch } from "./modules/food";
export { aiScanText, aiScanImage, aiScanBarcode, aiScanAudio, generateDailyInsight } from "./modules/ai";
export { updateProfile, getProfile } from "./modules/profile";
export { logWater, logWeight, logFasting, getHealthHistory } from "./modules/health";
export { deleteAccount } from "./modules/account";
export { reportAiResult } from "./modules/feedback";

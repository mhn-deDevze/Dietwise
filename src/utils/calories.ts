/**
 * Calorie & nutrition calculation helpers
 */
import { getLocalToday } from './date';

export type FitnessGoal = 'lose' | 'maintain' | 'gain';

// Calorie adjustments for goals
const GOAL_ADJUSTMENTS: Record<FitnessGoal, number> = {
  lose: -500,     // ~0.5 kg/week loss
  maintain: 0,
  gain: 500,      // ~0.5 kg/week gain
};

// Standard macro splits by goal
const MACRO_RATIOS: Record<FitnessGoal, { protein: number; carbs: number; fat: number }> = {
  lose:     { protein: 0.35, carbs: 0.35, fat: 0.30 },
  maintain: { protein: 0.30, carbs: 0.40, fat: 0.30 },
  gain:     { protein: 0.30, carbs: 0.45, fat: 0.25 },
};

export interface CalorieResult {
  bmr: number;
  tdee: number;
  dailyCalories: number;
  proteinGoal: number;  // grams
  carbsGoal: number;    // grams
  fatGoal: number;      // grams
}

/**
 * Calculate BMR (Basal Metabolic Rate) using Mifflin-St Jeor equation
 */
export function calculateBMR(
  weight: number, // kg
  height: number, // cm
  age: number,
  gender: 'male' | 'female'
): number {
  if (gender === 'male') {
    return 10 * weight + 6.25 * height - 5 * age + 5;
  }
  return 10 * weight + 6.25 * height - 5 * age - 161;
}

/**
 * Automatically resolve Age chronologically exactly using Date of Birth
 */
export function calculateAgeFromDOB(dob: string | undefined): number {
  if (!dob) return 25; // Safe default for unmigrated profiles
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return 25;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}


/**
 * Calculate TDEE (Total Daily Energy Expenditure)
 */
export function calculateTDEE(
  bmr: number,
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active'
): number {
  const multipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
  };
  return Math.round(bmr * multipliers[activityLevel]);
}

/**
 * Calculate personalized daily calorie and macro goals
 */
export function calculateGoals(
  gender: 'male' | 'female',
  weightKg: number,
  heightCm: number,
  age: number,
  activity: 'sedentary' | 'light' | 'moderate' | 'active',
  goal: FitnessGoal
): CalorieResult {
  const bmr = calculateBMR(weightKg, heightCm, age, gender);
  const tdee = calculateTDEE(bmr, activity);
  const dailyCalories = Math.max(1200, Math.round(tdee + GOAL_ADJUSTMENTS[goal]));

  const ratios = MACRO_RATIOS[goal];

  // 1g protein = 4 cal, 1g carbs = 4 cal, 1g fat = 9 cal
  const proteinGoal = Math.round((dailyCalories * ratios.protein) / 4);
  const carbsGoal = Math.round((dailyCalories * ratios.carbs) / 4);
  const fatGoal = Math.round((dailyCalories * ratios.fat) / 9);

  return { bmr, tdee, dailyCalories, proteinGoal, carbsGoal, fatGoal };
}

/**
 * Get calorie percentage of daily goal
 */
export function getCaloriePercentage(consumed: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(Math.round((consumed / goal) * 100), 100);
}

/**
 * Calculate remaining calories
 */
export function getRemainingCalories(consumed: number, goal: number): number {
  return Math.max(goal - consumed, 0);
}

/**
 * Format calorie number with locale-appropriate formatting
 */
export function formatCalories(calories: number): string {
  return Math.round(calories).toLocaleString();
}

/**
 * Generate a unique ID
 */
export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

/**
 * Get today's date as YYYY-MM-DD
 */
export function getTodayDate(): string {
  return getLocalToday();
}


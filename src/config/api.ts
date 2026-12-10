import Constants from 'expo-constants';

/**
 * NutriSnap API — all data and AI go through the Node backend.
 * Set `EXPO_PUBLIC_API_URL` or `app.json` → `expo.extra.apiUrl`.
 */
const fromExtra = Constants.expoConfig?.extra?.apiUrl as string | undefined;
export const API_BASE_URL =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) ||
  fromExtra ||
  'http://127.0.0.1:3000';

/** Use mock AI/food paths when true (no server / keys needed). */
export const USE_MOCK = false;

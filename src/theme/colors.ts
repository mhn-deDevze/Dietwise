/**
 * Dietwise colour palettes
 * Light (Oat, default) + Dark (Forest)
 */

export type ThemeMode = 'dark' | 'light';

// ─── Color contract ──────────────────────────────────
export interface AppColors {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  secondary: string;
  secondaryLight: string;
  secondaryDark: string;
  background: string;
  surface: string;
  surfaceLight: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  protein: string;
  carbs: string;
  fat: string;
  // Pastel card backgrounds for macro chips
  cardFat: string;
  cardProtein: string;
  cardCarbs: string;
  // Active nav pill
  navPill: string;
  navPillText: string;
  gradientPrimary: readonly [string, string];
  gradientSecondary: readonly [string, string];
  gradientCalorie: readonly [string, string];
  gradientBackground: readonly [string, string];
  border: string;
  borderLight: string;
  overlay: string;
  white: string;
  black: string;
  transparent: string;
}

// ─── Brand palette (Dietwise: solid colour, no gradients) ─────────

export const brand = {
  forest: '#0E3B2E',
  forestSoft: '#1F5544',
  forestMuted: '#3D5C51',
  mist: '#C9DDD3',
  oat: '#F5F1E8',
  oatDeep: '#ECE6D8',
  zest: '#D4F25A',
  leaf: '#34C77B',
  leafLight: '#6FDCA0',
  tangerine: '#FF7A45',
  sky: '#5AB8FF',
  lilac: '#A98BFF',
  sun: '#FFC93D',
  coral: '#FF8266',
  blueberry: '#8C98FF',
} as const;

// ─── Shared tokens ───────────────────────────────────

const shared = {
  success: brand.leaf,
  warning: brand.sun,
  error: '#E5484D',
  info: brand.sky,
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
};

// ─── Dark palette (Forest night) ─────────────────────

export const darkColors: AppColors = {
  ...shared,
  primary: brand.zest,
  primaryLight: '#E2F78A',
  primaryDark: '#B8D63A',
  secondary: brand.tangerine,
  secondaryLight: '#FF9A70',
  secondaryDark: '#E0612E',
  background: '#0A2A21',
  surface: brand.forest,
  surfaceLight: brand.forestSoft,
  surfaceElevated: '#174A3A',
  textPrimary: brand.oat,
  textSecondary: brand.mist,
  textMuted: '#9DB8AC',
  textInverse: brand.forest,
  protein: brand.coral,
  carbs: brand.sun,
  fat: brand.blueberry,
  cardFat: brand.blueberry,
  cardProtein: brand.coral,
  cardCarbs: brand.sun,
  navPill: brand.zest,
  navPillText: brand.forest,
  // Solid fills kept in gradient shape so existing gradient components render flat
  gradientPrimary: [brand.zest, brand.zest] as const,
  gradientSecondary: [brand.tangerine, brand.tangerine] as const,
  gradientCalorie: [brand.zest, brand.zest] as const,
  gradientBackground: ['#0A2A21', '#0A2A21'] as const,
  border: brand.forestSoft,
  borderLight: '#174A3A',
  overlay: 'rgba(5, 20, 15, 0.6)',
};

// ─── Light palette (Oat day, default) ────────────────

export const lightColors: AppColors = {
  ...shared,
  primary: brand.forest,
  primaryLight: brand.leaf,
  primaryDark: '#082219',
  secondary: brand.tangerine,
  secondaryLight: '#FF9A70',
  secondaryDark: '#E0612E',
  background: brand.oat,
  surface: '#FFFFFF',
  surfaceLight: brand.oatDeep,
  surfaceElevated: '#FFFFFF',
  textPrimary: brand.forest,
  textSecondary: brand.forestMuted,
  textMuted: '#5E786E',
  textInverse: brand.oat,
  protein: brand.coral,
  carbs: brand.sun,
  fat: brand.blueberry,
  cardFat: brand.blueberry,
  cardProtein: brand.coral,
  cardCarbs: brand.sun,
  navPill: brand.forest,
  navPillText: brand.zest,
  gradientPrimary: [brand.forest, brand.forest] as const,
  gradientSecondary: [brand.tangerine, brand.tangerine] as const,
  gradientCalorie: [brand.leaf, brand.leaf] as const,
  gradientBackground: [brand.oat, brand.oat] as const,
  border: brand.oatDeep,
  borderLight: '#F0EBDF',
  overlay: 'rgba(14, 59, 46, 0.45)',
};

// Backward-compatible default export (light mode is the default)
export const colors = lightColors;

export type ColorKey = keyof AppColors;

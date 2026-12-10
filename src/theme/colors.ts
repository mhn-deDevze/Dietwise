/**
 * NutriSnap Color Palettes
 * Dark (default) + Light theme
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

// ─── Shared tokens ───────────────────────────────────

const shared = {
  success: '#00D68F',
  warning: '#FFB800',
  error: '#FF4757',
  info: '#3498DB',
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
};

// ─── Dark palette ────────────────────────────────────

export const darkColors: AppColors = {
  ...shared,
  primary: '#E8956D',
  primaryLight: '#F0AA85',
  primaryDark: '#C97A52',
  secondary: '#6C5CE7',
  secondaryLight: '#8B7EEE',
  secondaryDark: '#5A4BD1',
  background: '#0D0D0D',
  surface: '#1A1A2E',
  surfaceLight: '#222240',
  surfaceElevated: '#2A2A4A',
  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0B8',
  textMuted: '#6B6B80',
  textInverse: '#0D0D0D',
  // Macros
  protein: '#F4B26A',
  carbs: '#A8C4D4',
  fat: '#F28B82',
  cardFat: '#3D2020',
  cardProtein: '#3D2D10',
  cardCarbs: '#1A2A30',
  // Nav pill
  navPill: '#FFFFFF',
  navPillText: '#0D0D0D',
  // Gradients
  gradientPrimary: ['#F2C5B5', '#E8AA94'] as const,
  gradientSecondary: ['#6C5CE7', '#A855F7'] as const,
  gradientCalorie: ['#F28B82', '#F4B26A'] as const,
  gradientBackground: ['#1A1A2E', '#0D0D0D'] as const,
  border: '#2A2A4A',
  borderLight: '#3A3A5A',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

// ─── Light palette (warm pastel — reference image) ───

export const lightColors: AppColors = {
  ...shared,
  // Brand — Emerald Green
  primary: '#10B981',
  primaryLight: '#34D399',
  primaryDark: '#059669',
  secondary: '#FF9500', // Fire red/orange for streak etc
  secondaryLight: '#FFB84D',
  secondaryDark: '#CC7700',
  // Surfaces — pure white / light gray
  background: '#F5F5F7',
  surface: '#FFFFFF',
  surfaceLight: '#F9F9FB',
  surfaceElevated: '#FFFFFF',
  // Text
  textPrimary: '#111111',
  textSecondary: '#666666',
  textMuted: '#999999',
  textInverse: '#FFFFFF',
  // Macros — Green, Blue, Yellow
  fat: '#FFCC00',
  protein: '#34C759',
  carbs: '#007AFF',
  // Macro card backgrounds
  cardFat: '#FFFFFF',
  cardProtein: '#FFFFFF',
  cardCarbs: '#FFFFFF',
  // Nav pill — kept original black/white per user request
  navPill: '#2B2B2B',
  navPillText: '#FFFFFF',
  // Gradients
  gradientPrimary: ['#34D399', '#10B981'] as const,
  gradientSecondary: ['#FFB84D', '#FF9500'] as const,
  gradientCalorie: ['#10B981', '#059669'] as const,
  gradientBackground: ['#F5F5F7', '#F5F5F7'] as const,
  // Borders
  border: '#E5E5EA',
  borderLight: '#F0F0F0',
  overlay: 'rgba(0, 0, 0, 0.4)',
};

// Backward-compatible default export (light mode as primary for redesign)
export const colors = lightColors;

export type ColorKey = keyof AppColors;

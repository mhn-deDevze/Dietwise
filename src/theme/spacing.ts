/**
 * Dietwise spacing and layout system
 */

export const spacing = {
  // Base spacing scale (4px increments)
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,

  // Screen padding
  screenHorizontal: 20,
  screenVertical: 16,

  // Card padding
  cardPadding: 16,
  cardRadius: 22,
  cardRadiusLg: 28,

  // Component spacing
  sectionGap: 24,
  itemGap: 12,
  inlineGap: 8,
} as const;

export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 18,
  '2xl': 22,
  '3xl': 28,
  full: 9999,
} as const;

export const shadows = {
  sm: {
    boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.15)',
  },
  md: {
    boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.2)',
  },
  lg: {
    boxShadow: '0px 8px 16px rgba(0, 0, 0, 0.25)',
  },
  glow: {
    boxShadow: '0px 0px 12px rgba(0, 214, 143, 0.3)',
  },
} as const;

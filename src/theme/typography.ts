/**
 * Dietwise typography: Bricolage Grotesque for display, Inter for body.
 * Fonts are loaded in app/_layout.tsx via @expo-google-fonts.
 */

export const fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  displayBold: 'BricolageGrotesque_700Bold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
  bodyExtraBold: 'Inter_800ExtraBold',
} as const;

type Weight = string | number | undefined;

/** Custom fonts carry their weight in the family name, so map fontWeight to a family. */
export function fontForWeight(weight: Weight, display = false): string {
  const w = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight) || 400;
  if (display) return w >= 800 ? fonts.display : fonts.displayBold;
  if (w >= 800) return fonts.bodyExtraBold;
  if (w >= 700) return fonts.bodyBold;
  if (w >= 600) return fonts.bodySemibold;
  if (w >= 500) return fonts.bodyMedium;
  return fonts.body;
}

const fontFamily = fonts.body;

export const typography = {
  // Font families
  fontFamily,
  fontFamilyBold: fonts.bodyBold,
  fontFamilyDisplay: fonts.display,

  // Font sizes
  sizes: {
    xs: 10,
    sm: 12,
    md: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
    '5xl': 48,
  },

  // Font weights
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },

  // Line heights
  lineHeights: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },

  // Predefined text styles
  heading1: {
    fontFamily: fonts.display,
    fontSize: 36,
    fontWeight: '800' as const,
    lineHeight: 43,
    letterSpacing: -0.5,
  },
  heading2: {
    fontFamily: fonts.display,
    fontSize: 28,
    fontWeight: '700' as const,
    lineHeight: 34,
    letterSpacing: -0.3,
  },
  heading3: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    fontWeight: '600' as const,
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 24,
  },
  bodySmall: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
    lineHeight: 16,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
  },
} as const;

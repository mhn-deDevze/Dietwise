/**
 * Public legal page URLs (HTTPS). Set EXPO_PUBLIC_* in `.env` before production builds.
 * Use the same privacy URL in App Store Connect, Play Console, and RevenueCat.
 */
const DEFAULT_PRIVACY = 'https://nutrisnap-privacy.netlify.app/';
const DEFAULT_TERMS = 'https://nutrisnap-terms.netlify.app/';

export function getPrivacyPolicyUrl(): string {
  const u = process.env.EXPO_PUBLIC_PRIVACY_URL?.trim();
  return u || DEFAULT_PRIVACY;
}

export function getTermsOfServiceUrl(): string {
  const u = process.env.EXPO_PUBLIC_TERMS_URL?.trim();
  return u || DEFAULT_TERMS;
}

/** Support inbox shown in the app, the legal pages, and both store listings. */
export const SUPPORT_EMAIL = 'dietwise.support@gmail.com';

/** True while the build still points at the old NutriSnap-era pages (must be false for release). */
export function usingPlaceholderLegalUrls(): boolean {
  return !process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() || !process.env.EXPO_PUBLIC_TERMS_URL?.trim();
}

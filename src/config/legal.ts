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

/**
 * Authentication Service for NutriSnap (Firebase Auth)
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signInWithCredential,
  GoogleAuthProvider,
  OAuthProvider,
  User,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { getProfile, saveProfile } from './db';
import { logoutRevenueCat } from './revenuecat';
import { UserProfile } from '../store/useStore';
import { enforceRateLimit, RateLimitError } from '../utils/rateLimit';
import { isValidDisplayName, isValidEmail, normalizeName, validatePassword } from '../utils/validation';
import * as AuthSession from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

/** Redirect URI sent to Google — must be listed on the Web OAuth client in Google Cloud Console. */
export function getGoogleOAuthRedirectUri(): string {
  return AuthSession.makeRedirectUri({
    scheme: 'nutrisnap',
    path: '',
  });
}

export type AuthErrorType =
  | 'INVALID_EMAIL'
  | 'INVALID_NAME'
  | 'WRONG_PASSWORD'
  | 'USER_NOT_FOUND'
  | 'EMAIL_IN_USE'
  | 'WEAK_PASSWORD'
  | 'TOO_MANY_REQUESTS'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

export class AuthError extends Error {
  type: AuthErrorType;

  constructor(type: AuthErrorType, message: string) {
    super(message);
    this.name = 'AuthError';
    this.type = type;
  }
}

function mapFirebaseError(code: string): AuthErrorType {
  switch (code) {
    case 'auth/invalid-email':
      return 'INVALID_EMAIL';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'WRONG_PASSWORD';
    case 'auth/user-not-found':
      return 'USER_NOT_FOUND';
    case 'auth/email-already-in-use':
      return 'EMAIL_IN_USE';
    case 'auth/weak-password':
      return 'WEAK_PASSWORD';
    case 'auth/too-many-requests':
      return 'TOO_MANY_REQUESTS';
    case 'auth/network-request-failed':
      return 'NETWORK_ERROR';
    default:
      return 'UNKNOWN';
  }
}

export async function signUp(
  email: string,
  password: string,
  name: string
): Promise<User> {
  try {
    if (!name || name.length > 80) {
      throw new AuthError('INVALID_NAME', 'Please enter a valid name (2-80 characters).');
    }
    if (!email || email.length > 254) {
      throw new AuthError('INVALID_EMAIL', 'Please enter a valid email address.');
    }
    if (!password || password.length > 128) {
      throw new AuthError('WEAK_PASSWORD', 'Password must be at least 8 characters and include letters and numbers.');
    }

    const normalizedName = normalizeName(name);
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidDisplayName(normalizedName)) {
      throw new AuthError('INVALID_NAME', 'Please enter a valid name (2-80 characters).');
    }
    if (!isValidEmail(normalizedEmail)) {
      throw new AuthError('INVALID_EMAIL', 'Please enter a valid email address.');
    }
    const pwd = validatePassword(password);
    if (!pwd.ok) {
      throw new AuthError(
        'WEAK_PASSWORD',
        'Password must be at least 8 characters and include letters and numbers.'
      );
    }

    enforceRateLimit('auth_action', 5, 60000);
    const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
    const user = credential.user;

    await updateProfile(user, { displayName: normalizedName });

    const { useStore } = require('../store/useStore');
    const storeProfile = useStore.getState().profile;
    const fullProfile: UserProfile = {
      ...storeProfile,
      name: normalizedName,
      email: normalizedEmail,
    };
    await saveProfile(user.uid, fullProfile);

    return user;
  } catch (error: any) {
    if (error instanceof AuthError) {
      throw error;
    }
    if (error instanceof RateLimitError) {
      throw new AuthError('TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.');
    }
    const type = mapFirebaseError(error?.code || '');
    throw new AuthError(type, error?.message || 'Sign up failed');
  }
}

export async function logIn(
  email: string,
  password: string
): Promise<User> {
  try {
    if (!email || email.length > 254) {
      throw new AuthError('INVALID_EMAIL', 'Please enter a valid email address.');
    }
    if (!password || password.length > 128 || password.includes('\0') || /[\r\n]/.test(password)) {
      throw new AuthError('WRONG_PASSWORD', 'Incorrect email or password.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      throw new AuthError('INVALID_EMAIL', 'Please enter a valid email address.');
    }
    if (!password || !password.trim()) {
      throw new AuthError('WRONG_PASSWORD', 'Password is required.');
    }

    enforceRateLimit('auth_action', 5, 60000);
    const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
    return credential.user;
  } catch (error: any) {
    if (error instanceof AuthError) {
      throw error;
    }
    if (error instanceof RateLimitError) {
      throw new AuthError('TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.');
    }
    const type = mapFirebaseError(error?.code || '');
    throw new AuthError(type, error?.message || 'Login failed');
  }
}

export async function logOut(): Promise<void> {
  try {
    await logoutRevenueCat().catch(() => {});
    await signOut(auth);
  } catch (error: any) {
    throw new AuthError('UNKNOWN', error?.message || 'Logout failed');
  }
}

export async function resetPassword(email: string): Promise<void> {
  try {
    if (!email || email.length > 254) {
      throw new AuthError('INVALID_EMAIL', 'Please enter a valid email address.');
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      throw new AuthError('INVALID_EMAIL', 'Please enter a valid email address.');
    }
    enforceRateLimit('auth_action', 5, 60000);
    await sendPasswordResetEmail(auth, normalizedEmail);
  } catch (error: any) {
    if (error instanceof AuthError) {
      throw error;
    }
    if (error instanceof RateLimitError) {
      throw new AuthError('TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.');
    }
    const type = mapFirebaseError(error?.code || '');
    throw new AuthError(type, error?.message || 'Password reset failed');
  }
}

export function onAuthChange(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function restoreSession(): Promise<string | null> {
  return auth.currentUser?.uid || null;
}

// ── Google Sign-In ────────────────────────────────────────────

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const GOOGLE_ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '';

/** True when Google sign-in has the client ID it needs on this platform. */
export function isGoogleSignInConfigured(): boolean {
  if (Platform.OS === 'ios') return Boolean(GOOGLE_IOS_CLIENT_ID);
  if (Platform.OS === 'android') return Boolean(GOOGLE_ANDROID_CLIENT_ID);
  return Boolean(GOOGLE_WEB_CLIENT_ID);
}

export function useGoogleAuth() {
  const redirectUri = getGoogleOAuthRedirectUri();

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: GOOGLE_WEB_CLIENT_ID || undefined,
    iosClientId: GOOGLE_IOS_CLIENT_ID || undefined,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID || undefined,
    redirectUri,
    scopes: ['openid', 'profile', 'email'],
    responseType: 'id_token',
  });

  if (__DEV__ && request?.redirectUri) {
    console.log('[Google OAuth] Register this redirect URI in Google Cloud Console:', request.redirectUri);
  }

  return { request, response, promptAsync, redirectUri };
}

/** Creates or completes the Firestore profile after a Google or Apple sign-in. */
async function ensureProfileForSocialUser(user: User, preferredName?: string): Promise<void> {
  const { useStore } = require('../store/useStore');
  const store = useStore.getState();

  try {
    const existing = await getProfile(user.uid);

    let name = normalizeName(preferredName || user.displayName || '');
    if (!name || name.length < 2) {
      name = user.email ? normalizeName(user.email.split('@')[0]) : 'User';
    }
    if (!name || name.length < 2) {
      name = 'User';
    }

    if (!existing) {
      const updatedProfile = { ...store.profile, name, email: user.email ?? '' };
      store.updateProfile({ name, email: user.email ?? '' });
      await saveProfile(user.uid, updatedProfile);
    } else if (!existing.name) {
      const updatedProfile = { ...store.profile, ...existing, name, email: user.email ?? '' };
      store.updateProfile({ name, email: user.email ?? '' });
      await saveProfile(user.uid, updatedProfile);
    }
  } catch (dbError) {
    console.error('[Social Auth] Failed to initialize/fetch user profile in Firestore:', dbError);
  }
}

export async function firebaseLoginWithGoogleIdToken(idToken: string): Promise<User> {
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(auth, credential);
  await ensureProfileForSocialUser(result.user);
  return result.user;
}

/** Sign in with Apple is offered on iOS only (required there when Google sign-in is offered). */
export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Native Sign in with Apple, exchanged for a Firebase session.
 * Returns null if the user cancels the Apple sheet.
 */
export async function signInWithApple(): Promise<User | null> {
  const rawNonce = `${Crypto.randomUUID()}${Crypto.randomUUID()}`;
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  let appleCredential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    appleCredential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (e) {
    if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return null;
    throw e;
  }
  if (!appleCredential.identityToken) {
    throw new Error('Apple did not return a sign-in token.');
  }

  const provider = new OAuthProvider('apple.com');
  const credential = provider.credential({ idToken: appleCredential.identityToken, rawNonce });
  const result = await signInWithCredential(auth, credential);

  // Apple shares the name only on the very first sign-in, so keep it now.
  const fullName = [appleCredential.fullName?.givenName, appleCredential.fullName?.familyName]
    .filter(Boolean)
    .join(' ');
  await ensureProfileForSocialUser(result.user, fullName || undefined);
  return result.user;
}

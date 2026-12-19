/**
 * Crash and error reporting through Sentry.
 * Off unless EXPO_PUBLIC_SENTRY_DSN is set, so local development and builds
 * without a Sentry project send nothing.
 */
import * as Sentry from '@sentry/react-native';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() || '';
let started = false;

export function initCrashReporting(): void {
  if (started || !DSN) return;
  Sentry.init({
    dsn: DSN,
    enabled: !__DEV__,
    // Health app: never attach IP addresses, request bodies or other personal data.
    sendDefaultPii: false,
    tracesSampleRate: 0,
  });
  started = true;
}

/** Links reports to the Firebase uid only (no name or email). */
export function setCrashReportingUser(uid: string | null): void {
  if (!started) return;
  Sentry.setUser(uid ? { id: uid } : null);
}

export function reportError(error: unknown, context?: Record<string, unknown>): void {
  if (!started) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
}

import { sanitizeEmail, sanitizeText } from './sanitize';

export function isValidEmail(email: string): boolean {
  const e = sanitizeEmail(email);
  if (!e || e.length > 254) return false;
  // Strictly check standard email characters to prevent NoSQL/XSS injections.
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(e);
}

export function normalizeName(name: string): string {
  return sanitizeText(name).replace(/\s+/g, ' ').trim();
}

export function isValidDisplayName(name: string): boolean {
  const n = normalizeName(name);
  if (n.length < 2 || n.length > 80) return false;
  // Prevent common injection/scripting characters
  const forbiddenChars = /[<>{}$[\]\\;]/;
  return !forbiddenChars.test(n);
}

export type PasswordValidation = {
  ok: boolean;
  minLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
};

export function validatePassword(password: string): PasswordValidation {
  const minLength = password.length >= 8 && password.length <= 128;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasNullByte = password.includes('\0');
  const hasLineBreaks = /[\r\n]/.test(password);
  return {
    ok: minLength && hasLetter && hasNumber && !hasNullByte && !hasLineBreaks,
    minLength,
    hasLetter,
    hasNumber,
  };
}

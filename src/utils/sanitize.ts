/**
 * User Input Sanitization Utility
 *
 * Provides functions to safely clean up strings before they hit local state,
 * local DB, or remote APIs.
 */

/**
 * Strips HTML tags and standardizes whitespace, dropping non-printable characters.
 * Perfect for free-form or user-entered names/bios/descriptions.
 */
export const sanitizeText = (input: string | undefined | null): string => {
  if (!input) return '';
  // Remove HTML/XML tags
  let cleaned = input.replace(/<\/?[^>]+(>|$)/g, '');
  // Remove non-printable characters (keep standard text, whitespace, punctuation)
  cleaned = cleaned.replace(/[^\x20-\x7E\s]/g, '');
  // Replace multiple whitespaces/newlines with a single space (optional depending on use-case,
  // but good for basic text. For multiline text, we may just want to trim ends)
  // Let's just trim the ends and strip multiple spaces but keep newlines
  cleaned = cleaned.replace(/[^\S\r\n]+/g, ' '); 
  return cleaned.trim();
};

/**
 * Deep-cleans an email input to ensure valid parsing structure.
 */
export const sanitizeEmail = (input: string | undefined | null): string => {
  if (!input) return '';
  // Remove all whitespace
  let cleaned = input.replace(/\s+/g, '');
  // Lowercase
  return cleaned.toLowerCase();
};

/**
 * Specifically cleans numbers that come out of TextInputs (e.g., custom numeric keyboards).
 */
export const sanitizeNumberString = (input: string | undefined | null): string => {
  if (!input) return '';
  // Remove anything that isn't a digit, period, or minus sign
  return input.replace(/[^0-9.-]/g, '');
};

/**
 * Sanitizes and validates a Date of Birth string.
 * Expects input in YYYY-MM-DD format.
 * Returns the cleaned YYYY-MM-DD string if valid, or null if invalid.
 *
 * Validation rules:
 *  - Must match YYYY-MM-DD pattern
 *  - Month must be 01–12, day must be valid for that month/year
 *  - Date must not be in the future
 *  - Resulting age must be between 5 and 120
 */
export const sanitizeDOB = (input: string | undefined | null): string | null => {
  if (!input) return null;

  // Strip anything that isn't a digit or hyphen
  const cleaned = input.replace(/[^0-9-]/g, '');

  // Must match strict YYYY-MM-DD pattern
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return null;

  const [yearStr, monthStr, dayStr] = cleaned.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  // Basic range checks
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;

  // Validate it's a real calendar date using Date constructor
  // (month is 0-indexed in JS Date)
  const dateObj = new Date(year, month - 1, day);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month - 1 ||
    dateObj.getDate() !== day
  ) {
    return null; // e.g. Feb 30 would fail here
  }

  // Must not be in the future
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (dateObj > today) return null;

  // Age must be between 5 and 120
  let age = today.getFullYear() - dateObj.getFullYear();
  const m = today.getMonth() - dateObj.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dateObj.getDate())) {
    age--;
  }
  if (age < 5 || age > 120) return null;

  return cleaned;
};

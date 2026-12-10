/**
 * Unit Conversion Utilities for NutriSnap
 *
 * Internal storage is ALWAYS metric (kg, cm).
 * These helpers convert for display/input only.
 */

// ─── Weight ──────────────────────────────────────────

const KG_TO_LBS = 2.20462;

export function kgToLbs(kg: number): number {
  return Math.round(kg * KG_TO_LBS * 10) / 10;
}

export function lbsToKg(lbs: number): number {
  return Math.round((lbs / KG_TO_LBS) * 10) / 10;
}

// ─── Height ──────────────────────────────────────────

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = cm / 2.54;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54 * 10) / 10;
}

// ─── Display Formatters ──────────────────────────────

export function formatWeight(kg: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') {
    return `${kgToLbs(kg)} lbs`;
  }
  return `${kg} kg`;
}

export function formatHeight(cm: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') {
    const { feet, inches } = cmToFtIn(cm);
    return `${feet}'${inches}"`;
  }
  return `${cm} cm`;
}

export function weightUnit(units: 'metric' | 'imperial'): string {
  return units === 'imperial' ? 'lbs' : 'kg';
}

export function heightUnit(units: 'metric' | 'imperial'): string {
  return units === 'imperial' ? 'ft/in' : 'cm';
}

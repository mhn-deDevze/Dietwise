import { I18nManager, Platform } from 'react-native';

/**
 * Check if the app is currently in RTL mode
 */
export function isRTL(): boolean {
  return I18nManager.isRTL;
}

/**
 * Get flex direction based on RTL
 */
export function rowDirection(): 'row' | 'row-reverse' {
  return I18nManager.isRTL ? 'row-reverse' : 'row';
}

/**
 * Get text alignment based on RTL
 */
export function textAlign(): 'left' | 'right' {
  return I18nManager.isRTL ? 'right' : 'left';
}

/**
 * Mirror a horizontal value for RTL
 */
export function mirrorValue(ltrValue: number): number {
  return I18nManager.isRTL ? -ltrValue : ltrValue;
}

/**
 * Get start/end padding/margin keys for RTL support
 */
export function horizontalStart(): 'paddingLeft' | 'paddingRight' {
  return I18nManager.isRTL ? 'paddingRight' : 'paddingLeft';
}

export function horizontalEnd(): 'paddingLeft' | 'paddingRight' {
  return I18nManager.isRTL ? 'paddingLeft' : 'paddingRight';
}

/**
 * Writing direction for text components
 */
export function writingDirection(): 'rtl' | 'ltr' {
  return I18nManager.isRTL ? 'rtl' : 'ltr';
}

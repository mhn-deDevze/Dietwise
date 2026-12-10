import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';
import * as Localization from 'expo-localization';

import en from './en.json';
import ur from './ur.json';

const resources = {
  en: { translation: en },
  ur: { translation: ur },
};

// Detect device locale, default to English
const deviceLocale = Localization.getLocales()?.[0]?.languageCode ?? 'en';
const supportedLangs = ['en', 'ur'];
const defaultLang = supportedLangs.includes(deviceLocale) ? deviceLocale : 'en';

i18n.use(initReactI18next).init({
  resources,
  lng: defaultLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

// Fix for inverted layout (RTL mismatch): Force React Native layout to match the app's language,
// rather than the device's system-level layout setting (e.g., if a user has an Arabic phone but the app defaults to English)
const isRTL = defaultLang === 'ur';
if (I18nManager.isRTL !== isRTL) {
  I18nManager.allowRTL(isRTL);
  I18nManager.forceRTL(isRTL);
  // Note: App needs to be reloaded/restarted if this condition hits for the very first time.
}

/**
 * Switch language and update RTL layout direction
 */
export const changeLanguage = async (lang: 'en' | 'ur') => {
  await i18n.changeLanguage(lang);
  const isRTL = lang === 'ur';
  if (I18nManager.isRTL !== isRTL) {
    I18nManager.forceRTL(isRTL);
    I18nManager.allowRTL(isRTL);
    // Note: RTL changes require an app restart to take effect on native
  }
};

export default i18n;

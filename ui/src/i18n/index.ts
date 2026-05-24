<<<<<<< HEAD
import i18n, { type InitOptions, type TOptions } from "i18next";
import { initReactI18next, useTranslation as useReactI18nextTranslation } from "react-i18next";

import { DEFAULT_LOCALE, i18nextResources, supportedLocales } from "./locales";

const i18nextOptions: InitOptions = {
  resources: i18nextResources,
  lng: DEFAULT_LOCALE,
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: supportedLocales,
  defaultNS: "translation",
  interpolation: { escapeValue: false },
  returnObjects: false,
  initAsync: false,
};

void i18n.use(initReactI18next).init(i18nextOptions).catch((error: unknown) => {
  console.error("Failed to initialize i18next", error);
});

export function t(key: string, options: TOptions = {}) {
  return i18n.t(key, options);
}

export const useTranslation = useReactI18nextTranslation;
export { i18n };
=======
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ko from './locales/ko.json';
import en from './locales/en.json';

const detectedLng = typeof navigator !== 'undefined' && navigator.language
  ? (navigator.language.startsWith('ko') ? 'ko' : 'en')
  : 'en';

i18n.use(initReactI18next).init({
  resources: {
    ko: { translation: ko },
    en: { translation: en },
  },
  lng: detectedLng,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

// Sync document.documentElement.lang with active language
i18n.on('languageChanged', (lng: string) => {
  document.documentElement.lang = lng;
});
// Initial sync
if (typeof document !== 'undefined') {
  document.documentElement.lang = detectedLng;
}

export default i18n;
>>>>>>> fix/ime-composition

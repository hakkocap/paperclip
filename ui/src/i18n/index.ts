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

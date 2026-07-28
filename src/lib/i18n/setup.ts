import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

/**
 * i18n bootstrap.
 *
 * v1.0 ships English only, but the framework is wired from day one so strings
 * can move into locale files incrementally rather than in one risky sweep.
 * Additional locales are added to `resources` and lazily loaded from there.
 */
export const NAMESPACES = ['common', 'empty', 'palette', 'editor', 'settings', 'errors'] as const;

export const SUPPORTED_LANGUAGES = [{ code: 'en', label: 'English' }] as const;

let initialised = false;

export function initI18n(): typeof i18n {
  if (initialised) return i18n;

  void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources: { en },
      fallbackLng: 'en',
      supportedLngs: SUPPORTED_LANGUAGES.map((language) => language.code),
      ns: [...NAMESPACES],
      defaultNS: 'common',
      // React escapes output already; double-escaping mangles quotes.
      interpolation: { escapeValue: false },
      detection: {
        order: ['localStorage', 'navigator', 'htmlTag'],
        caches: ['localStorage'],
        lookupLocalStorage: 'fileview-language',
      },
      // Missing keys should be loud in development and silent in production.
      saveMissing: false,
      debug: false,
      react: { useSuspense: false },
    });

  // Keep the document language attribute in step for screen readers and
  // hyphenation.
  i18n.on('languageChanged', (language) => {
    document.documentElement.lang = language;
    document.documentElement.dir = i18n.dir(language);
  });

  initialised = true;
  return i18n;
}

export { i18n };

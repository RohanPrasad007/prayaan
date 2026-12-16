import { createInstance } from 'i18next';
import type { TFunction } from 'i18next';
import { en } from './locales/en';
import { hi } from './locales/hi';
import { kn } from './locales/kn';

export interface AppMessageNamespaces {}
declare module 'i18next' {
  interface ResourceNamespaceMap extends AppMessageNamespaces {
    vtCommon: typeof en;
  }
  interface CustomTypeOptions {
    strictKeyChecks: true;
    strictInterpolationChecks: true;
  }
}

export const languages = ['en', 'hi', 'kn'] as const;
export type VtLanguage = (typeof languages)[number];
export const indianLocales = { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' } as const;
export const languageNames = {
  en: 'English',
  hi: 'हिन्दी',
  kn: 'ಕನ್ನಡ',
} as const;
/** This contract does not read/write preferences or replace Driver storage. */
export const preferenceKeys = {
  web: 'vt_language',
  driver: 'vt_driver_language',
} as const;

/** Request presentation follows the root's rendered locale, never auth/storage state. */
export function readWebPresentationLanguage(): VtLanguage {
  return resolveLanguage(
    typeof document === 'undefined' ? undefined : document.documentElement.lang,
  );
}

export function resolveLanguage(value: unknown): VtLanguage {
  if (typeof value !== 'string') return 'en';
  const normalized = value.trim().toLowerCase();
  for (const language of languages)
    if (
      normalized === language ||
      normalized === indianLocales[language].toLowerCase()
    )
      return language;
  return 'en';
}

export const catalogs = { en, hi, kn } as const;
export type { LocaleCatalog } from './locales/en';
export type AppMessageResources = Record<VtLanguage, Record<string, object>>;

/** Static app namespaces only; require exact parity before exposing a bundle. */
export function defineAppMessages<T extends object>(
  namespace: string,
  values: {
    en: T;
    hi: import('./locales/en').LocaleCatalog<T>;
    kn: import('./locales/en').LocaleCatalog<T>;
  },
): AppMessageResources {
  if (!/^[A-Za-z][A-Za-z0-9]+$/.test(namespace) || namespace === 'vtCommon')
    throw new Error('Invalid or reserved locale namespace');
  for (const language of languages) {
    const errors = validateCatalog(values.en, values[language]);
    if (errors.length)
      throw new Error(`${namespace}/${language}: ${errors.join('; ')}`);
  }
  return Object.fromEntries(
    languages.map((language) => [language, { [namespace]: values[language] }]),
  ) as AppMessageResources;
}
const resources = {
  en: { vtCommon: en },
  hi: { vtCommon: hi },
  kn: { vtCommon: kn },
};
// No detector, backend, persistence, shared mutable request language or missing-key upload.
function createEngine(
  language: VtLanguage,
  escapeValue: boolean,
  additional?: AppMessageResources,
) {
  for (const namespace of new Set(
    Object.values(additional ?? {}).flatMap((value) => Object.keys(value)),
  )) {
    if (namespace === 'vtCommon' || !/^[A-Za-z][A-Za-z0-9]+$/.test(namespace))
      throw new Error('Invalid or reserved locale namespace');
    const source = additional?.en[namespace];
    if (!source) throw new Error(`${namespace}: English source required`);
    for (const value of languages) {
      const target = additional?.[value]?.[namespace];
      if (!target) throw new Error(`${namespace}/${value}: missing namespace`);
      const errors = validateCatalog(source, target);
      if (errors.length)
        throw new Error(`${namespace}/${value}: ${errors.join('; ')}`);
    }
  }
  const combined = Object.fromEntries(
    languages.map((value) => {
      if (additional?.[value] && 'vtCommon' in additional[value])
        throw new Error('vtCommon is reserved');
      return [value, { ...resources[value], ...additional?.[value] }];
    }),
  );
  const instance = createInstance();
  void instance.init({
    initAsync: false,
    resources: JSON.parse(JSON.stringify(combined)),
    lng: language,
    fallbackLng: 'en',
    supportedLngs: [...languages],
    load: 'languageOnly',
    ns: [
      ...new Set([
        'vtCommon',
        ...Object.values(additional ?? {}).flatMap((value) =>
          Object.keys(value),
        ),
      ]),
    ],
    defaultNS: 'vtCommon',
    returnNull: false,
    returnEmptyString: false,
    saveMissing: false,
    interpolation: { escapeValue },
  });
  return instance;
}
const engine = createEngine('en', true);
/** For React text nodes only: React performs escaping. Never insert through raw HTML. */
export function createTextI18n(
  language: VtLanguage = 'en',
  additional?: AppMessageResources,
) {
  return createEngine(language, false, additional);
}
const translators = Object.fromEntries(
  languages.map((language) => [
    language,
    engine.getFixedT(language, 'vtCommon'),
  ]),
) as Record<VtLanguage, TFunction<'vtCommon'>>;

/** Bound locale: concurrent recipients never call a global changeLanguage(). */
export function getTranslator(language: VtLanguage): TFunction<'vtCommon'> {
  return translators[language];
}

export function flattenCatalog(
  catalog: object,
  prefix = '',
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(catalog).flatMap(([key, value]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      return typeof value === 'string'
        ? [[path, value]]
        : Object.entries(flattenCatalog(value, path));
    }),
  );
}

/** Exact keys and interpolation parity; this cannot certify linguistic accuracy. */
export function validateCatalog(source: object, target: object): string[] {
  const expected = flattenCatalog(source),
    actual = flattenCatalog(target);
  const errors: string[] = [];
  const variables = (text: string) =>
    [
      ...new Set(
        [...text.matchAll(/{{\s*([\w]+)\s*}}/g)].map((match) => match[1]),
      ),
    ]
      .sort()
      .join(',');
  for (const [key, value] of Object.entries(expected)) {
    if (!(key in actual)) errors.push(`${key}: missing key`);
    else if (!actual[key].trim()) errors.push(`${key}: empty translation`);
    else if (variables(value) !== variables(actual[key]))
      errors.push(`${key}: interpolation mismatch`);
  }
  for (const key of Object.keys(actual))
    if (!(key in expected)) errors.push(`${key}: unexpected key`);
  return errors;
}

/** Labels for imperative map controls; updates do not recreate the map or change a gate. */
export const mapControlLabels = {
  en: { zoomIn: 'Zoom in', zoomOut: 'Zoom out' },
  hi: { zoomIn: 'ज़ूम इन करें', zoomOut: 'ज़ूम आउट करें' },
  kn: { zoomIn: 'ಜೂಮ್ ಇನ್ ಮಾಡಿ', zoomOut: 'ಜೂಮ್ ಔಟ್ ಮಾಡಿ' },
} as const;
export { feedbackCopy, feedbackFailure } from './feedback';

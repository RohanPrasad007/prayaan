import { useEffect } from 'react';
import { useDriverLanguage } from './driverLanguage';
import { hindiCopy, type DriverCopyKey } from './catalog';
import { kannadaCopy } from './kannada';

import { translateDriverCopy, type Values } from './translate';

/** Explicit app-copy call sites only. Never pass business/customer text here. */
type CopyParameter<Key extends string> =
  Key extends `${string}{${infer Name}}${infer Rest}`
    ? Name | CopyParameter<Rest>
    : never;
type CopyArguments<Key extends DriverCopyKey> = [CopyParameter<Key>] extends [
  never,
]
  ? [values?: Values]
  : [
      values: Record<
        CopyParameter<Key>,
        string | number | boolean | null | undefined
      >,
    ];
export function driverCopy<Key extends DriverCopyKey>(
  key: Key,
  ...args: CopyArguments<Key>
): string {
  return translateDriverCopy(
    useDriverLanguage.getState().language,
    key,
    args[0],
  );
}
export function useAppLanguage() {
  const language = useDriverLanguage((state) => state.language);
  const hydrate = useDriverLanguage((state) => state.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  return language;
}
export function driverLocale(): 'en-IN' | 'hi-IN' | 'kn-IN' {
  return { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' }[
    useDriverLanguage.getState().language
  ] as 'en-IN' | 'hi-IN' | 'kn-IN';
}
/** Only for reviewed app-owned metadata, never names/addresses/incident statements. */
const keys = Object.keys(hindiCopy) as DriverCopyKey[];
const reverse = new Map<string, DriverCopyKey>(
  keys.flatMap((key): [string, DriverCopyKey][] => [
    [hindiCopy[key], key],
    [kannadaCopy[key], key],
  ]),
);
function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function pattern(template: string) {
  const names: string[] = [];
  let source = '^',
    offset = 0;
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    source +=
      escapePattern(template.slice(offset, match.index)) +
      String.raw`([\s\S]*?)`;
    names.push(match[1]);
    offset = match.index! + match[0].length;
  }
  return {
    names,
    expression: new RegExp(
      source + escapePattern(template.slice(offset)) + '$',
      'u',
    ),
  };
}
const templates = keys
  .filter(
    (key) =>
      /\{\w+\}/.test(key) &&
      key.replace(/\{\w+\}/g, '').replace(/[^A-Za-z]/g, '').length > 8,
  )
  .flatMap((key) =>
    [key, hindiCopy[key], kannadaCopy[key]].map((text) => ({
      key,
      ...pattern(text),
    })),
  );
export function driverLabel(
  value: string,
  language = useDriverLanguage.getState().language,
): string {
  if (Object.hasOwn(hindiCopy, value))
    return translateDriverCopy(language, value as DriverCopyKey);
  const english = reverse.get(value);
  if (english) return translateDriverCopy(language, english);
  for (const template of templates) {
    const match = template.expression.exec(value);
    if (match)
      return translateDriverCopy(
        language,
        template.key,
        Object.fromEntries(
          template.names.map((name, index) => [name, match[index + 1]]),
        ),
      );
  }
  return value;
}
const errorCopy: Record<string, DriverCopyKey> = {
  DRIVER_IDENTITY_INVALID:
    'Your Driver profile could not be verified. Retry sign-in or contact your Fleet operator.',
  SESSION_BINDING_REQUIRED: 'Return to Driver sign-in',
  DRIVER_SESSION_CHANGED: 'Return to Driver sign-in',
  DRIVER_BUILD_UPDATE_REQUIRED:
    'Contact your Fleet operator to review enrollment and account access.',
  INVITATION_REQUIRED:
    'Provided by your fleet operator for initial mobile app binding',
  ERR_INVALID_DELIVERY_OTP:
    'Please enter the full 6-digit receiver security code.',
  ERR_PICKUP_OTP_FAILED: 'Failed to verify the seller pickup code. Try again.',
  REVIEW_REQUIRED: 'Measurement requires review',
  LOAD_REVIEW_REQUIRED: 'Weight variance review is pending',
  QUANTITY_ALREADY_RECORDED: 'See saved measurement',
  UNSAFE_REPLAY:
    'This action cannot be retried safely. Check the current trip state before taking another action.',
  DRIVER_SESSION_REQUIRED: 'Return to Driver sign-in',
  OTP_DELIVERY_UNAVAILABLE:
    'Unable to process authentication request. Please try again.',
  MANUAL_DOCUMENT_REVIEW_REQUIRED:
    'MANUAL_DOCUMENT_REVIEW_REQUIRED — Ask your fleet operator to arrange driver document review.',
};
export function driverError(value: unknown, code?: string): string {
  if ((value == null || value === '') && !code) return '';
  const detail =
    value && typeof value === 'object'
      ? (value as { message?: unknown; code?: unknown })
      : undefined;
  const text =
    typeof value === 'string'
      ? value
      : typeof detail?.message === 'string'
        ? detail.message
        : '';
  if (Object.hasOwn(hindiCopy, text)) return driverLabel(text);
  const rendered = driverLabel(text);
  if (rendered !== text) return rendered;
  const reference =
    code ?? (typeof detail?.code === 'string' ? detail.code : undefined);
  // Preserve existing English API guidance; Hindi unknowns use localized recovery.
  if (useDriverLanguage.getState().language === 'en' && text) return text;
  const fallback =
    reference && errorCopy[reference]
      ? translateDriverCopy(
          useDriverLanguage.getState().language,
          errorCopy[reference],
        )
      : driverCopy(
          'Could not complete this action. Refresh and retry. If it continues, contact your fleet operator.',
        );
  return reference && /^[A-Z][A-Z0-9_]{2,80}$/.test(reference)
    ? `${fallback} (${reference})`
    : fallback;
}

const statusKeys = new Map(
  keys.map((key) => [key.toUpperCase().replace(/_/g, ' '), key]),
);
/** Machine codes are changed only at reviewed display boundaries. */
export function driverStatus(value: string): string {
  if (useDriverLanguage.getState().language === 'en') return value;
  const normalized = value.toUpperCase().replace(/_/g, ' ');
  const key =
    normalized === 'LOADING' ? 'Cargo loading' : statusKeys.get(normalized);
  return key
    ? translateDriverCopy(useDriverLanguage.getState().language, key)
    : `${driverCopy('Unknown status')} (${value})`;
}

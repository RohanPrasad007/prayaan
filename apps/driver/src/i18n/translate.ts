import type { DriverLanguage } from './driverLanguage';
import { hindiCopy, type DriverCopyKey } from './catalog';
export type Values = Record<
  string,
  string | number | boolean | null | undefined
>;
export function translateDriverCopy(
  language: DriverLanguage,
  key: DriverCopyKey,
  values: Values = {},
): string {
  const template = language === 'hi' ? hindiCopy[key] || key : key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) =>
    String(values[name] ?? '—'),
  );
}

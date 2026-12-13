export function appName(value?: string): string {
  return value?.trim() || 'VT';
}
export const BRAND_NAME = appName(process.env.NEXT_PUBLIC_APP_NAME);

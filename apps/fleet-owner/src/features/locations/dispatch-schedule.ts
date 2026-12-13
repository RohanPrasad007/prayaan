export const localDispatchTime = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
/** Unedited displayed minutes must not truncate saved seconds/milliseconds. */
export function dispatchTimeIso(value: string, saved?: string) {
  if (saved && value === localDispatchTime(new Date(saved))) return saved;
  return Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString()
    : '';
}

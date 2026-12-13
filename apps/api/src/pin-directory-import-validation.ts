export function validSourceDate(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) return false;
  // India Post releases are dated in India; UTC can still be on the previous day.
  const todayInIndia = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  return value <= todayInIndia;
}

export function pinField(row: Record<string, string>, ...names: string[]): string {
  const normalized = Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key.toLowerCase().replace(/[^a-z0-9]/g, ""), String(value ?? "").trim(),
  ]));
  return names.map((name) => normalized[name]).find(Boolean) ?? "";
}

export function assertCompletePinSnapshot(
  inserted: number, skipped: number, distinctPins: number, states: number,
): void {
  // The official all-India file has many more records. These are conservative
  // floors to reject a preview, truncated export, or mismapped CSV headers.
  if (inserted < 50_000 || distinctPins < 10_000 || states < 20
    || skipped > inserted / 5) {
    throw new Error(`PIN_DIRECTORY_INCOMPLETE: inserted=${inserted}, skipped=${skipped}, pins=${distinctPins}, states=${states}`);
  }
}

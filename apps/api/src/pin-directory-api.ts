import { validSourceDate } from "./pin-directory-import-validation.js";

const resourceId = "5c2f62fe-5afa-4119-a499-fec9d604d5bd";
const pageSize = 5_000;
type PinApiPage = { total?: unknown; count?: unknown; offset?: unknown; updated?: unknown;
  records?: unknown };

async function requestPage(url: URL, offset: number, request: typeof fetch): Promise<PinApiPage> {
  let failure = "PIN_API_UNAVAILABLE";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, attempt * 1_000));
    let response: Response;
    try { response = await request(url, { signal: AbortSignal.timeout(30_000) }); }
    catch { continue; }
    if (!response.ok) {
      failure = `PIN_API_HTTP_${response.status}`;
      if (response.status !== 429 && response.status < 500) break;
      continue;
    }
    try { return await response.json() as PinApiPage; }
    catch { failure = "PIN_API_RESPONSE_INVALID"; }
  }
  throw new Error(`${failure}:offset=${offset}`);
}

export function pinApiSourceDate(updated: unknown): string {
  if (typeof updated !== "number" || !Number.isSafeInteger(updated) || updated <= 0) {
    throw new Error("PIN_API_METADATA_INVALID");
  }
  const sourceDate = new Date(updated * 1_000 + 330 * 60_000).toISOString().slice(0, 10);
  if (!validSourceDate(sourceDate)) throw new Error("PIN_API_SOURCE_DATE_INVALID");
  return sourceDate;
}

export async function fetchOfficialPinDirectory(apiKey: string,
  request: typeof fetch = fetch, pageDelayMs = 500): Promise<{
    sourceDate: string; total: number; rows: Record<string, unknown>[] }> {
  if (!apiKey) throw new Error("DATA_GOV_IN_API_KEY_REQUIRED");
  const rows: Record<string, unknown>[] = [];
  let total: number | null = null;
  let updated: number | null = null;
  while (total === null || rows.length < total) {
    const url = new URL(`https://api.data.gov.in/resource/${resourceId}`);
    url.searchParams.set("api-key", apiKey);
    url.searchParams.set("format", "json");
    url.searchParams.set("offset", String(rows.length));
    url.searchParams.set("limit", String(pageSize));
    const page = await requestPage(url, rows.length, request);
    if (!Number.isSafeInteger(page.total) || Number(page.total) < 50_000 || Number(page.total) > 500_000
      || !Number.isSafeInteger(page.updated) || Number(page.updated) <= 0
      || String(page.offset) !== String(rows.length) || !Array.isArray(page.records)
      || page.count !== page.records.length || page.records.length === 0
      || page.records.length > pageSize || total !== null && page.total !== total
      || updated !== null && page.updated !== updated
      || rows.length + page.records.length > Number(page.total)
      || page.records.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
      throw new Error("PIN_API_SNAPSHOT_CHANGED_OR_INCOMPLETE");
    }
    total = Number(page.total);
    updated = Number(page.updated);
    rows.push(...page.records as Record<string, unknown>[]);
    if (rows.length < total && pageDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, pageDelayMs));
    }
  }
  return { sourceDate: pinApiSourceDate(updated), total: total!, rows };
}

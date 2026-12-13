import { createReadStream } from "node:fs";
import { parse } from "csv-parse";
import { adminTransaction } from "./db.js";
import { config } from "./config.js";
import { fetchOfficialPinDirectory } from "./pin-directory-api.js";
import { assertCompletePinSnapshot, pinField, validSourceDate } from "./pin-directory-import-validation.js";

const [filename, suppliedDate] = process.argv.slice(2);
const api = filename === "--api" ? await fetchOfficialPinDirectory(config.DATA_GOV_IN_API_KEY ?? "") : null;
const sourceDate = api?.sourceDate ?? suppliedDate;
if (!filename || !sourceDate || !validSourceDate(sourceDate) || api && suppliedDate) {
  throw new Error("Usage: npm run import:pins -- <official-directory.csv> <YYYY-MM-DD> or npm run import:pins:api");
}
let inserted = 0;
let skipped = 0;
await adminTransaction(async (client) => {
  // Re-importing the same dated release is atomic and idempotent.
  await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`pin-directory:${sourceDate}`]);
  await client.query("delete from app.pin_directory where source_date=$1", [sourceDate]);
  const reader = api?.rows ?? createReadStream(filename).pipe(parse({
    columns: true, bom: true, skip_empty_lines: true, relax_quotes: true,
  }));
  const batch: Array<{ pin_code: string; office_name: string; district: string; state: string;
    office_type: string | null; delivery_status: string | null }> = [];
  const flush = async () => {
    if (!batch.length) return;
    const result = await client.query(
      `insert into app.pin_directory(source_date,pin_code,office_name,district,state,office_type,delivery_status)
       select $1,r.pin_code,r.office_name,r.district,r.state,r.office_type,r.delivery_status
       from jsonb_to_recordset($2::jsonb) as r(pin_code text,office_name text,district text,state text,
         office_type text,delivery_status text) on conflict do nothing`,
      [sourceDate, JSON.stringify(batch)],
    );
    inserted += result.rowCount ?? 0;
    batch.length = 0;
  };
  for await (const source of reader) {
    const row = source as Record<string, string>;
    const pin = pinField(row, "pincode", "pin", "pinno");
    const office = pinField(row, "officename", "office");
    const district = pinField(row, "district", "districtname");
    const state = pinField(row, "state", "statename");
    if (!/^\d{6}$/.test(pin) || !office || !district || !state) { skipped++; continue; }
    batch.push({ pin_code: pin, office_name: office, district, state,
      office_type: pinField(row, "officetype") || null,
      delivery_status: pinField(row, "deliverystatus", "delivery") || null });
    if (batch.length >= 500) await flush();
  }
  await flush();
  const coverage = await client.query<{ pins: number; states: number }>(
    `select count(distinct pin_code)::int as pins,count(distinct state)::int as states
     from app.pin_directory where source_date=$1`, [sourceDate],
  );
  assertCompletePinSnapshot(inserted, skipped, coverage.rows[0]?.pins ?? 0, coverage.rows[0]?.states ?? 0);
});
console.info(JSON.stringify({ sourceMode: api ? "DATA_GOV_IN_API" : "CSV", sourceDate,
  sourceTotal: api?.total ?? null, inserted, skipped }));

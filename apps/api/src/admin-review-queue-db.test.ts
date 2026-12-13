import { randomUUID } from 'node:crypto';
import express from 'express';
import pg from 'pg';
import { expect, it, vi } from 'vitest';
import { config } from './config.js';
interface QueueRow {
  id: string;
  kind: string;
  documents: {
    id: string;
    documentType: string;
    uploaded: boolean;
    current: boolean;
    reviewDecision: string | null;
  }[];
  reviewed_documents: number;
}
const adapter = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('./db.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./db.js')>();
  return { ...actual, pool: { query: adapter.query } };
});
import verificationRouter from './routes/platform-verifications.js';
import documentRouter from './routes/platform-documents.js';
import { errorHandler } from './http.js';
import { verificationQueueResultSchema } from './routes/platform-verifications-schema.js';

it('orders and searches globally before pagination, returns current document IDs only, and rolls back every fixture', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  const app = express();
  app.use(verificationRouter, documentRouter, errorHandler);
  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const get = async (path: string) => {
    const res = await fetch(
      `http://127.0.0.1:${address.port}/platform/${path}`,
    );
    expect(res.status, await res.clone().text()).toBe(200);
    return res.json() as Promise<{
      data: QueueRow[];
      nextOffset: number | null;
    }>;
  };
  const prefix = `Queue-${randomUUID()}`,
    user = randomUUID(),
    business = randomUUID();
  const vehicles = Array.from({ length: 31 }, () => randomUUID()),
    docs: string[] = vehicles.map(() => randomUUID());
  const drivers = [randomUUID(), randomUUID()];
  try {
    await client.query('begin');
    adapter.query.mockImplementation((...args: [string, unknown[]?]) =>
      client.query(...args),
    );
    await client.query(
      `insert into better_auth."user"(id,name,email,"emailVerified") values($1,'Queue fixture',$2,true)`,
      [user, `${user}@example.invalid`],
    );
    await client.query(
      `insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$2,'FLEET_OWNER',$3)`,
      [business, prefix, user],
    );
    await client.query(
      `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity,verification_status,created_at)
      select id,$2||'-'||ordinality,$3,'QA'||replace(id::text,'-',''),'OPEN',1000,10,10,'PENDING','2026-01-01'::timestamptz + ordinality * interval '1 second' from unnest($1::uuid[]) with ordinality as v(id,ordinality)`,
      [vehicles, prefix, business],
    );
    for (const [i, id] of drivers.entries())
      await client.query(
        `insert into app.drivers(id,public_ref,owner_business_id,full_name,phone_e164,kyc_status,created_at) values($1,$2,$3,$4,$5,'PENDING','2026-01-01 00:00:31+00')`,
        [
          id,
          `${prefix}-driver-${i}`,
          business,
          `${prefix} Driver ${i}`,
          `+91${String(BigInt('0x' + id.replaceAll('-', '').slice(0, 10)) % 10000000000n).padStart(10, '0')}`,
        ],
      );
    await client.query(
      `insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,status,uploaded_at,uploaded_by_auth_user_id)
      select d,v,$3,'REGISTRATION_CERTIFICATE','fixture.png',$4||'/'||d,'image/png',100,'PENDING_REVIEW','2026-01-01'::timestamptz + ordinality * interval '1 second',$5
      from unnest($1::uuid[],$2::uuid[]) with ordinality as f(d,v,ordinality)`,
      [docs, vehicles, business, prefix, user],
    );
    const search = encodeURIComponent(prefix),
      first = await get(`verifications?search=${search}&status=ALL`),
      second = await get(`verifications?search=${search}&offset=25&status=ALL`);
    expect(verificationQueueResultSchema.safeParse(first).success).toBe(true);
    expect(first.data).toHaveLength(25);
    expect(second.data).toHaveLength(8);
    expect(second.nextOffset).toBeNull();
    const expected = [
      ...vehicles.map((id, i) => ({ id, kind: 'VEHICLE', time: i + 1 })),
      ...drivers.map((id) => ({ id, kind: 'DRIVER', time: 31 })),
    ].sort(
      (a, b) =>
        b.time - a.time ||
        a.kind.localeCompare(b.kind) ||
        b.id.localeCompare(a.id),
    );
    expect(
      [...first.data, ...second.data].map((r) => r.kind + ':' + r.id),
    ).toEqual(expected.map((r) => r.kind + ':' + r.id));
    const filtered = await get(`verifications?kind=VEHICLE&search=${search}`);
    expect(filtered.data[0]!.id).toBe(vehicles[30]);
    const oldest = await get(
      `verifications?search=${encodeURIComponent('QA' + vehicles[0]!.replaceAll('-', ''))}`,
    );
    expect(oldest.data.map((r) => r.id)).toEqual([vehicles[0]]);
    expect(
      (
        await get(
          `verifications?search=${encodeURIComponent(prefix + "%' OR 1=1 --")}`,
        )
      ).data,
    ).toEqual([]);
    expect(
      (await get(`verifications?kind=DRIVER&search=${search}`)).data.map(
        (r) => r.id,
      ),
    ).toEqual(expected.filter((r) => r.kind === 'DRIVER').map((r) => r.id));
    const latest = first.data.find((r) => r.id === vehicles[30]);
    expect(latest!.documents).toEqual([
      {
        id: docs[30],
        documentType: 'REGISTRATION_CERTIFICATE',
        uploaded: true,
        current: false,
        reviewDecision: null,
      },
    ]);
    expect(JSON.stringify(first)).not.toMatch(
      /storage_path|signedReadUrl|fixture.png/,
    );
    const allDocs = [];
    let offset: number | null = 0;
    while (offset !== null) {
      const page = await get(
        `document-review-queue?kind=VEHICLE_DOCUMENT&limit=50&offset=${offset}`,
      );
      allDocs.push(...page.data.filter((r) => docs.includes(r.id)));
      offset = page.nextOffset;
      if (allDocs.length === docs.length) break;
      if (offset !== null && offset > 1000)
        throw new Error('Fixture pagination exceeded');
    }
    expect(allDocs.map((r) => r.id)).toEqual([...docs].reverse());
    const replacement = randomUUID();
    await client.query(
      `insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,status,uploaded_at,uploaded_by_auth_user_id,created_at) values($1,$2,$3,'REGISTRATION_CERTIFICATE','replacement.png',$4,'image/png',100,'PENDING_REVIEW',now(),$5,now()+interval '1 second')`,
      [replacement, vehicles[30], business, `${prefix}/${replacement}`, user],
    );
    const replaced = await get(
      `verifications?search=${encodeURIComponent('QA' + vehicles[30]!.replaceAll('-', ''))}`,
    );
    expect(replaced.data[0]!.documents[0]!.id).toBe(replacement);
    expect(replaced.data[0]!.reviewed_documents).toBe(0);
    expect(
      (await get('document-review-queue?kind=VEHICLE_DOCUMENT')).data[0]!.id,
    ).toBe(replacement);
    // The same UUID in different document tables still has a total order by kind.
    await client.query(
      `insert into app.driver_kyc_assets(id,driver_id,document_type,storage_path,mime_type,max_bytes,status,submitted_at) values($1,$2,'AADHAAR_FRONT',$3,'image/png',100,'READY',now())`,
      [replacement, drivers[0], `${prefix}/driver-${replacement}`],
    );
    const tiedDocs = (await get('document-review-queue?limit=50')).data.filter(
      (row: { id: string }) => row.id === replacement,
    );
    expect(tiedDocs.map((row: { kind: string }) => row.kind)).toEqual([
      'DRIVER_ASSET',
      'VEHICLE_DOCUMENT',
    ]);
    const invalid = await fetch(
      `http://127.0.0.1:${address.port}/platform/verifications?search=${'x'.repeat(101)}`,
    );
    expect(invalid.status).toBe(400);
  } finally {
    await client.query('rollback');
    await client.end();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 60000);

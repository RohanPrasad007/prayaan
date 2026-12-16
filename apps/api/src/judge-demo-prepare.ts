import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import type { Pool } from 'pg';
import { judgeId, type JudgeSeedOptions } from './judge-demo-seed.js';

export type JudgeUploadTicket = {
  bucket: string;
  storagePath: string;
  token: string;
};
/** Shared by the operator CLI and real HTTP/database tests. Storage bytes are
 * injected at the provider boundary; authentication and review use normal APIs. */
export async function prepareJudgeDemo(input: {
  installation: string;
  options: JudgeSeedOptions;
  base: string;
  db: Pick<Pool, 'query'>;
  upload: (ticket: JudgeUploadTicket, bytes: Buffer) => Promise<void>;
}) {
  const { installation, options, base, db: adminPool } = input;
  type Identity = { scope: 'legacy' | 'fleet' | 'driver'; token: string };
  async function request(path: string, identity?: Identity, body?: object) {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(identity
          ? {
              Authorization: `Bearer ${identity.token}`,
              ...(identity.scope === 'legacy'
                ? {}
                : { 'X-VT-App': identity.scope }),
            }
          : {}),
        ...(body ? { 'Idempotency-Key': randomUUID() } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const json = await response.json();
    if (!response.ok)
      throw Error(
        `${path}: ${json.error?.code || response.status}: ${json.error?.message || json.message || 'request failed'}`,
      );
    return json.data ?? json;
  }
  async function login(
    scope: Identity['scope'],
    key: string,
  ): Promise<Identity> {
    const data = await request(
      `/api/auth${scope === 'legacy' ? '' : `/${scope}`}/judge-sign-in`,
      undefined,
      { email: `${key}@judge.prayaan.invalid` },
    );
    if (data.user?.id !== `judge-demo:${installation}:${key}`)
      throw Error('Judge identity mismatch');
    return { scope, token: data.token };
  }
  const reason =
    'Synthetic judge demo preparation; NOT real identity, issuer or roadworthiness verification';
  const expiresOn = new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .slice(0, 10);
  const marker = await adminPool.query(
    'select installation_id,database_mode from app.judge_demo_environment where active and expires_at>now()',
  );
  if (marker.rows[0]?.installation_id !== installation)
    throw Error('Seed and activate the matching judge installation first');
  if (marker.rows[0].database_mode !== options.databaseMode)
    throw Error('Judge database mode mismatch');
  const count = await adminPool.query(
    'select count(*)::int as count from better_auth."user" where id not like $1',
    [`judge-demo:${installation}:%`],
  );
  if (count.rows[0].count && options.databaseMode !== 'SHARED_STAGING')
    throw Error('Refusing a database with ordinary users');
  const admin = await login('legacy', 'admin'),
    fleet = await login('fleet', 'fleet'),
    driver = await login('driver', 'driver');
  await request('/api/v1/driver/session', driver, {});
  const fleetBusiness = judgeId(installation, 'fleet');
  // Separate endpoint pairs make both test loads discoverable before pooling.
  for (const [from, to] of [
    ['seller-a', 'buyer-a'],
    ['seller-b', 'buyer-b'],
  ] as const) {
    const selected: { locationId: string; version: number }[] = [];
    for (const key of [from, to]) {
      const label = `Judge operating base · ${key}`;
      const rows = await request(
        `/api/v1/businesses/${fleetBusiness}/locations`,
        fleet,
      );
      let location = rows.find((row: { label: string }) => row.label === label);
      if (!location) {
        const gate = await adminPool.query(
          `select v.* from app.business_location_versions v join app.business_locations l on l.id=v.location_id
          where l.business_id=$1 and v.version=l.current_version and l.archived_at is null`,
          [judgeId(installation, key)],
        );
        const source = gate.rows[0];
        if (!source) throw Error(`Missing seeded gate for ${key}`);
        location = await request(
          `/api/v1/businesses/${fleetBusiness}/locations`,
          fleet,
          {
            kind: 'OPERATING_BASE',
            label,
            city: source.city,
            addressLine: source.address_line,
            pinCode: source.pin_code,
            latitude: Number(source.latitude),
            longitude: Number(source.longitude),
          },
        );
      }
      if (
        (location.confirmation_status ??
          location.location?.confirmation_status) !== 'USER_CONFIRMED'
      ) {
        const confirmed = await request(
          `/api/v1/businesses/${fleetBusiness}/locations/${location.id}/confirm`,
          fleet,
          { expectedVersion: location.current_version, pinConfirmed: true },
        );
        location.current_version = confirmed.version;
      }
      selected.push({
        locationId: location.id,
        version: location.current_version,
      });
    }
    const existing = await adminPool.query(
      'select id from app.fleet_service_corridors where fleet_business_id=$1 and origin_location_id=$2 and destination_location_id=$3',
      [fleetBusiness, selected[0]!.locationId, selected[1]!.locationId],
    );
    if (!existing.rowCount)
      await request('/api/v1/fleet/corridors', fleet, {
        fleetBusinessId: fleetBusiness,
        origin: selected[0],
        destination: selected[1],
        radiusM: 50000,
      });
  }
  const bytes = await sharp(
    Buffer.from(
      '<svg width="900" height="480"><rect width="100%" height="100%" fill="#edf7ef"/><text x="45" y="180" font-size="44" fill="#174c2d">JUDGE DEMO — SYNTHETIC DOCUMENT</text><text x="45" y="260" font-size="28">Not a licence, identity or roadworthiness certificate</text></svg>',
    ),
  )
    .png()
    .toBuffer();
  async function upload(ticket: JudgeUploadTicket) {
    await input.upload(ticket, bytes);
  }
  async function review(kind: string, id: string) {
    const previous = await adminPool.query(
      `select id from app.manual_document_reviews where ${kind === 'DRIVER_ASSET' ? 'driver_asset_id' : 'vehicle_document_id'}=$1 order by created_at desc limit 1`,
      [id],
    );
    if (!previous.rowCount)
      await request(`/api/v1/platform/document-reviews/${kind}/${id}`, admin, {
        decision: 'MANUALLY_REVIEWED',
        checksPerformed: [
          'Synthetic demo label and bytes inspected; no issuer verification',
        ],
        reason,
        expiresOn,
      });
  }
  async function approve(kind: string, id: string, done: string) {
    const path = `/api/v1/platform/verifications/${kind}/${id}`,
      view = await request(path, admin);
    if (view.status === done) return;
    if (!view.canApprove)
      throw Error(
        `${kind} still has unmet document prerequisites; inspect Admin Review Desk`,
      );
    await request(path, admin, {
      decision: 'APPROVE',
      reason,
      expectedRevision: view.revision,
    });
  }
  const driverId = judgeId(installation, 'driver'),
    vehicleId = judgeId(installation, 'vehicle');
  const state = await adminPool.query(
    'select kyc_status from app.drivers where id=$1',
    [driverId],
  );
  if (state.rows[0]?.kyc_status !== 'APPROVED') {
    const assets: string[] = [];
    for (const documentType of ['AADHAAR_FRONT', 'DRIVING_LICENSE']) {
      const existing = await adminPool.query(
        "select id from app.driver_kyc_assets where driver_id=$1 and document_type=$2 and status='READY' order by created_at desc limit 1",
        [driverId, documentType],
      );
      let id = existing.rows[0]?.id;
      if (!id) {
        const ticket = await request(
          '/api/v1/driver/kyc-upload-intents',
          driver,
          { documentType, mimeType: 'image/png', sizeBytes: bytes.length },
        );
        await upload(ticket);
        id = ticket.assetId;
        await request(
          `/api/v1/driver/kyc-documents/${id}/complete`,
          driver,
          {},
        );
      }
      assets.push(id);
    }
    if (state.rows[0]?.kyc_status !== 'SUBMITTED')
      await request('/api/v1/driver/submit-kyc', driver, {
        documentAssetIds: assets,
        consentVersion: 'judge-synthetic-v1',
      });
    for (const asset of assets) await review('DRIVER_ASSET', asset);
    await approve('DRIVER', driverId, 'APPROVED');
  }
  for (const documentType of [
    'REGISTRATION_CERTIFICATE',
    'FITNESS_CERTIFICATE',
    'INSURANCE_POLICY',
    'POLLUTION_UNDER_CONTROL',
  ]) {
    const existing = await adminPool.query(
      "select id from app.vehicle_documents where vehicle_id=$1 and document_type=$2 and status<>'UPLOAD_PENDING' order by created_at desc limit 1",
      [vehicleId, documentType],
    );
    let id = existing.rows[0]?.id;
    if (!id) {
      const ticket = await request(
        `/api/v1/vehicles/${vehicleId}/document-upload-intents`,
        fleet,
        {
          documentType,
          fileName: `JUDGE-SYNTHETIC-${documentType}.png`,
          mimeType: 'image/png',
          sizeBytes: bytes.length,
          documentNumber: `JUDGE-${documentType}`,
          ...(documentType === 'REGISTRATION_CERTIFICATE'
            ? {}
            : { validUntil: expiresOn }),
        },
      );
      await upload(ticket);
      id = ticket.documentId;
      await request(`/api/v1/documents/${id}/complete`, fleet, {});
    }
    await review('VEHICLE_DOCUMENT', id);
  }
  await approve('VEHICLE', vehicleId, 'VERIFIED');
  return { driverId, vehicleId };
}

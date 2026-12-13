import { randomUUID } from 'node:crypto';
import tls from 'node:tls';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import {
  actorContext,
  adminPool,
  adminTransaction,
  authPool,
  pool,
} from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import {
  enqueueMilestoneEmails,
  processMilestoneEmailOne,
} from './milestone-email.js';
import documentPacket from './routes/document-packet.js';
import { config } from './config.js';
import { processOne } from './worker.js';

// Keep a failed loopback/DB attempt bounded so finally can clean its synthetic rows.
const fixtureFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: AbortSignal.timeout(20_000) });
for (const fixturePool of [pool, adminPool, authPool])
  fixturePool.options.query_timeout = 15_000;

async function gmailInboxHas(
  subjectPart: string,
  recipient: string,
): Promise<boolean> {
  const socket = tls.connect({
    host: 'imap.gmail.com',
    port: 993,
    servername: 'imap.gmail.com',
  });
  socket.setTimeout(10000);
  let buffer = '';
  const pending = new Map<
    string,
    {
      resolve: (result: { ok: boolean; text: string }) => void;
      reject: (error: Error) => void;
    }
  >();
  socket.on('data', (chunk) => {
    buffer += chunk.toString();
    for (const [tag, action] of pending) {
      const result = new RegExp(
        `(?:^|\\r\\n)${tag} (OK|NO|BAD)[^\\r\\n]*\\r\\n`,
      ).exec(buffer);
      if (!result) continue;
      pending.delete(tag);
      action.resolve({ ok: result[1] === 'OK', text: buffer });
      buffer = '';
    }
  });
  socket.on('error', (error) => {
    for (const action of pending.values()) action.reject(error);
    pending.clear();
  });
  socket.on('timeout', () => socket.destroy(new Error('IMAP_TIMEOUT')));
  const quote = (value: string) =>
    `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
  const command = (tag: string, value: string) =>
    new Promise<{ ok: boolean; text: string }>((resolve, reject) => {
      pending.set(tag, { resolve, reject });
      socket.write(`${tag} ${value}\r\n`);
    });
  await new Promise<void>((resolve, reject) => {
    socket.once('secureConnect', resolve);
    socket.once('error', reject);
  });
  try {
    const login = await command(
      'a1',
      `LOGIN ${quote(config.SMTP_USER!)} ${quote(config.SMTP_PASSWORD!)}`,
    );
    if (!login.ok || !(await command('a2', 'SELECT INBOX')).ok) return false;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const result = await command(
        `s${attempt}`,
        `SEARCH HEADER SUBJECT ${quote(subjectPart)} HEADER TO ${quote(recipient)}`,
      );
      if (!result.ok) return false;
      if (/\* SEARCH [0-9]/.test(result.text)) return true;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return false;
  } finally {
    socket.end();
  }
}

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
}, 30_000);

it('keeps pooled seller packets separate and marks unofficial or missing documents truthfully', async () => {
  const users = Array.from({ length: 5 }, () => randomUUID());
  const liveMail = process.env.VT_LIVE_MAIL_ACCEPTANCE === '1';
  const [mailLocal, mailDomain] = (config.SMTP_USER ?? '').split('@');
  if (liveMail && (!mailLocal || mailDomain?.toLowerCase() !== 'gmail.com'))
    throw new Error('LIVE_MAIL_ACCEPTANCE_REQUIRES_GMAIL_SELF_INBOX');
  const mailbox = (index: number) =>
    liveMail && index < 2
      ? `${mailLocal}+vt${index}-${users[index]!.slice(0, 8)}@${mailDomain}`
      : `${users[index]}@example.test`;
  const businesses = Array.from({ length: 4 }, () => randomUUID());
  const order = randomUUID(),
    trip = randomUUID(),
    draft = randomUUID();
  const consignments = [randomUUID(), randomUUID()];
  const lots = [randomUUID(), randomUUID()],
    items = [randomUUID(), randomUUID()];
  const driver = randomUUID(),
    media = randomUUID(),
    evidence = randomUUID(),
    unload = randomUUID();
  const handoff = randomUUID();
  const vehicle = randomUUID(),
    session = randomUUID();
  const app = express();
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: session,
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(documentPacket, errorHandler);
  const server = app.listen(0);
  try {
    for (const [index, user] of users.entries())
      await adminPool.query(
        'insert into better_auth."user" (id,name,email,"emailVerified") values ($1,$2,$3,true)',
        [user, `Packet test ${index}`, mailbox(index)],
      );
    for (const [index, business] of businesses.entries()) {
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by) values ($1,$2,$3,$4,$5)`,
        [
          business,
          `PACKET-${business}`,
          `Packet business ${index}`,
          index === 3 ? 'FLEET_OWNER' : 'VENDOR',
          users[index],
        ],
      );
      if (index < 4)
        await adminPool.query(
          "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
          [business, users[index]],
        );
      if (index < 3)
        await adminPool.query(
          'insert into app.business_capabilities (business_id,capability) values ($1,$2)',
          [business, index === 0 ? 'BUYER' : 'SELLER'],
        );
    }
    await adminPool.query(
      `insert into app.orders (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
       values ($1,$2,$3,200,200,0)`,
      [order, `PACKET-ORDER-${order}`, businesses[0]],
    );
    for (const [index, lot] of lots.entries()) {
      await adminPool.query(
        `insert into app.product_lots (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty)
         values ($1,$2,$3,'Packet lot','KG',100,10,1)`,
        [lot, `PACKET-LOT-${lot}`, businesses[index + 1]],
      );
      await adminPool.query(
        `insert into app.order_items (id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
         values ($1,$2,$3,$4,'आम Packet lot','KG',1,100,100)`,
        [items[index], order, businesses[index + 1], lot],
      );
    }
    for (const [index, consignment] of consignments.entries())
      await adminPool.query(
        `insert into app.consignments (id,public_ref,order_id,seller_business_id)
       values ($1,$2,$3,$4)`,
        [
          consignment,
          `PACKET-CONS-${consignment}`,
          order,
          businesses[index + 1],
        ],
      );
    await adminPool.query(
      `insert into app.trips (id,public_ref,owner_business_id,planned_start_at,planned_end_at)
       values ($1,$2,$3,now()+interval '1 day',now()+interval '2 days')`,
      [trip, `PACKET-TRIP-${trip}`, businesses[3]],
    );
    for (const consignment of consignments)
      await adminPool.query(
        'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
        [trip, consignment],
      );
    await adminPool.query(
      `insert into app.order_invoice_drafts (id,order_id,seller_business_id,kind,version,snapshot,created_by)
       values ($1,$2,$3,'COMMERCIAL',1,'{}'::jsonb,$4)`,
      [draft, order, businesses[1], users[1]],
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const endpoint = `http://127.0.0.1:${address.port}/trips/${trip}/document-packet`;
    const get = (actor: number) =>
      fixtureFetch(endpoint, { headers: { 'x-test-actor': String(actor) } });
    const sellerA = await get(1);
    expect(sellerA.status, await sellerA.clone().text()).toBe(200);
    const sellerPacket = (await sellerA.json()).data;
    expect(sellerPacket.road).toBeNull();
    expect(sellerPacket.consignments[0]).toHaveProperty('bookedOrigin');
    expect(sellerPacket.consignments[0]).toHaveProperty('bookedDestination');
    expect(
      sellerPacket.consignments.map(
        (row: { consignmentId: string }) => row.consignmentId,
      ),
    ).toEqual([consignments[0]]);
    expect(sellerPacket.consignments[0].documents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'INVOICE_DRAFT',
          status: 'AVAILABLE_DRAFT',
          documentId: draft,
          official: false,
        }),
        expect.objectContaining({
          kind: 'E_WAY_BILL',
          status: 'UNDECIDED',
          official: false,
          downloadUrl: null,
        }),
        expect.objectContaining({ kind: 'LR_BILTY', status: 'MISSING' }),
        expect.objectContaining({ kind: 'E_POD', status: 'PENDING_HANDOFF' }),
      ]),
    );
    const sellerB = await get(2);
    expect(sellerB.status).toBe(200);
    const sellerBPacket = (await sellerB.json()).data;
    expect(
      sellerBPacket.consignments.map(
        (row: { consignmentId: string }) => row.consignmentId,
      ),
    ).toEqual([consignments[1]]);
    expect(sellerBPacket.consignments[0].documents[0]).toMatchObject({
      status: 'MISSING',
      documentId: null,
    });
    await adminPool.query(
      `insert into app.demo_eway_bills
       (consignment_id,trip_id,demo_reference,status,generated_at,valid_until,created_by_auth_user_id)
       values ($1,$2,$3,'SIMULATED',now()-interval '2 days',now()-interval '1 day',$4)`,
      [
        consignments[1],
        trip,
        `DEMO-EWB-${trip.replaceAll('-', '').slice(0, 12)}`,
        users[2],
      ],
    );
    const expiredPacket = (await (await get(2)).json()).data;
    expect(
      expiredPacket.consignments[0].documents.find(
        (entry: { kind: string }) => entry.kind === 'E_WAY_BILL',
      ),
    ).toMatchObject({
      status: 'EXPIRED_SIMULATION',
      official: false,
      downloadUrl: null,
    });
    await adminPool.query(
      "update app.demo_eway_bills set valid_until=now()+interval '1 day' where consignment_id=$1",
      [consignments[1]],
    );
    const simulatedPacket = (await (await get(2)).json()).data;
    expect(
      simulatedPacket.consignments[0].documents.find(
        (entry: { kind: string }) => entry.kind === 'E_WAY_BILL',
      ),
    ).toMatchObject({
      status: 'SIMULATED',
      official: false,
      downloadUrl: null,
    });
    const buyer = await get(0);
    expect(buyer.status).toBe(200);
    expect((await buyer.json()).data.consignments).toHaveLength(2);
    const fleetPacket = await get(3);
    expect(fleetPacket.status, await fleetPacket.clone().text()).toBe(200);
    const fleetManifest = (await fleetPacket.json()).data;
    expect(fleetManifest.consignments).toHaveLength(2);
    expect(fleetManifest.road).toMatchObject({
      status: 'INCOMPLETE',
      distanceM: null,
      tripVersion: 1,
      legs: [],
    });
    expect((await get(4)).status).toBe(404);
    const scoped = `http://127.0.0.1:${address.port}/trips/${trip}/consignments/${consignments[0]}/document-packet`;
    const buyerScoped = await fixtureFetch(scoped, {
      headers: { 'x-test-actor': '0' },
    });
    expect(buyerScoped.status).toBe(200);
    expect(
      (await buyerScoped.json()).data.consignments.map(
        (c: { consignmentId: string }) => c.consignmentId,
      ),
    ).toEqual([consignments[0]]);
    const scopedPdf = await fixtureFetch(`${scoped}/pdf`, {
      headers: { 'x-test-actor': '0' },
    });
    expect(scopedPdf.status).toBe(200);
    expect(scopedPdf.headers.get('content-type')).toContain('application/pdf');
    expect(scopedPdf.headers.get('content-disposition')).toContain(
      `vt-packet-${consignments[0]}.pdf`,
    );
    expect(
      Buffer.from(await scopedPdf.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
    expect(
      (
        await fixtureFetch(`${scoped}/pdf`, {
          headers: { 'x-test-actor': '2' },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await fixtureFetch(`${scoped}/pdf`, {
          headers: { 'x-test-actor': '4' },
        })
      ).status,
    ).toBe(404);
    const proofUrl = `http://127.0.0.1:${address.port}/trips/${trip}/consignments/${consignments[0]}/epod`;
    const generate = (actor: number) =>
      fixtureFetch(proofUrl, {
        method: 'POST',
        headers: { 'x-test-actor': String(actor) },
      });
    expect((await generate(0)).status).toBe(409);
    expect((await generate(2)).status).toBe(404);
    await adminPool.query(
      `insert into app.drivers (id,public_ref,owner_business_id,full_name,phone_e164,status)
       values ($1,$2,$3,'Packet test driver',$4,'ACTIVE')`,
      [
        driver,
        `PACKET-DRIVER-${driver}`,
        businesses[3],
        `+91${String(Math.floor(Math.random() * 9000000000) + 1000000000)}`,
      ],
    );
    await adminPool.query(
      `insert into app.media_assets (id,trip_id,driver_id,storage_path,mime_type,max_bytes,status)
       values ($1,$2,$3,$4,'image/jpeg',1000,'READY')`,
      [media, trip, driver, `packet-test/${media}`],
    );
    await adminPool.query(
      `insert into app.evidence_records (id,trip_id,driver_id,kind,storage_path,media_asset_id)
       values ($1,$2,$3,'DELIVERY',$4,$5)`,
      [evidence, trip, driver, `packet-test/${media}`, media],
    );
    await adminPool.query(
      `insert into app.load_events (id,trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,
         planned_package_count,actual_package_count,status,evidence_id)
       values ($1,$2,$3,$4,'UNLOAD',100,99,1,1,'RECORDED',$5)`,
      [unload, trip, consignments[0], driver, evidence],
    );
    await adminPool.query(
      `insert into app.load_event_items (load_event_id,order_item_id,planned_quantity,actual_quantity)
       values ($1,$2,1,1)`,
      [unload, items[0]],
    );
    await adminPool.query(
      `insert into app.delivery_handoff_codes
         (id,trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at,consumed_at,
          verified_by_driver_id,verified_evidence_id)
       values ($1,$2,$3,$4,$5,now()+interval '1 day',now(),$6,$7)`,
      [
        handoff,
        trip,
        consignments[0],
        users[0],
        '0'.repeat(64),
        driver,
        evidence,
      ],
    );
    await adminPool.query(
      `insert into app.trip_events (trip_id,actor_user_id,kind,details)
       values ($1,$2,'CONSIGNMENT_DELIVERY_CONFIRMED',$3)`,
      [trip, users[0], JSON.stringify({ consignmentId: consignments[0] })],
    );
    await adminPool.query(
      "update app.consignments set status='DELIVERED' where id=$1",
      [consignments[0]],
    );
    expect((await generate(4)).status).toBe(404);
    const generation = await adminPool.query<{ id: string }>(
      `insert into app.outbox_events (kind,aggregate_id,payload)
       values ('E_POD_GENERATION_REQUESTED',$1,$2) returning id`,
      [consignments[0], JSON.stringify({ tripId: trip })],
    );
    await adminPool.query(
      "update app.load_events set status='REVIEW_REQUIRED' where id=$1",
      [unload],
    );
    expect(await processOne({ eventId: generation.rows[0]!.id })).toBe(true);
    const delayedProof = await adminPool.query<{
      attempts: number;
      processed: boolean;
      dead: boolean;
      deferred: boolean;
      last_error: string;
    }>(
      `select attempts,processed_at is not null as processed,dead_lettered_at is not null as dead,
         available_at>now() as deferred,last_error
       from app.outbox_events where id=$1`,
      [generation.rows[0]!.id],
    );
    expect(delayedProof.rows[0]).toEqual({
      attempts: 1,
      processed: false,
      dead: false,
      deferred: true,
      last_error: 'UNLOAD_REVIEW_REQUIRED',
    });
    expect(
      (
        await adminPool.query(
          'select id from app.delivery_proof_documents where consignment_id=$1',
          [consignments[0]],
        )
      ).rows,
    ).toHaveLength(0);
    await adminPool.query(
      "update app.load_events set status='RECORDED' where id=$1",
      [unload],
    );
    await adminPool.query(
      'update app.outbox_events set available_at=now() where id=$1',
      [generation.rows[0]!.id],
    );
    expect(await processOne({ eventId: generation.rows[0]!.id })).toBe(true);
    const generated = await adminPool.query<{ id: string }>(
      'select id from app.delivery_proof_documents where trip_id=$1 and consignment_id=$2',
      [trip, consignments[0]],
    );
    expect(generated.rows).toHaveLength(1);
    const first = await generate(0);
    expect(first.status, await first.clone().text()).toBe(200);
    const proof = (await first.json()).data;
    expect(proof.id).toBe(generated.rows[0]!.id);
    expect(proof.snapshot).toMatchObject({
      kind: 'VT_DELIVERY_PROOF',
      official: false,
      deliveryEvidenceId: evidence,
      unloadedWeightKg: '99.000',
    });
    const proofEvents = await adminPool.query<{
      id: string;
      payload: { documentId: string };
    }>(
      "select id,payload from app.outbox_events where kind='E_POD_AVAILABLE' and aggregate_id=$1 order by created_at",
      [consignments[0]],
    );
    expect(proofEvents.rows).toHaveLength(1);
    expect(proofEvents.rows[0]!.payload.documentId).toBe(proof.id);
    expect(await processOne({ eventId: proofEvents.rows[0]!.id })).toBe(true);
    await adminTransaction(async (queued) => {
      await enqueueMilestoneEmails(queued, {
        id: proofEvents.rows[0]!.id,
        kind: 'E_POD_AVAILABLE',
        aggregate_id: consignments[0]!,
      });
      await enqueueMilestoneEmails(queued, {
        id: proofEvents.rows[0]!.id,
        kind: 'E_POD_AVAILABLE',
        aggregate_id: consignments[0]!,
      });
      const recipients = await queued.query<{ recipient_business_id: string }>(
        'select recipient_business_id from app.milestone_email_deliveries where outbox_event_id=$1',
        [proofEvents.rows[0]!.id],
      );
      expect(
        recipients.rows.map((row) => row.recipient_business_id).sort(),
      ).toEqual([businesses[0]!, businesses[1]!].sort());
    });
    const mailRows = await adminPool.query<{
      id: string;
      recipient_business_id: string;
    }>(
      'select id::text,recipient_business_id from app.milestone_email_deliveries where outbox_event_id=$1 order by recipient_business_id',
      [proofEvents.rows[0]!.id],
    );
    const buyerMail = mailRows.rows.find(
      (mail) => mail.recipient_business_id === businesses[0],
    )!;
    const sellerMail = mailRows.rows.find(
      (mail) => mail.recipient_business_id === businesses[1],
    )!;
    expect(
      await processMilestoneEmailOne({
        deliveryId: buyerMail.id,
        send: async () => ({
          messageId: `<vt-test-${buyerMail.id}@example.test>`,
        }),
      }),
    ).toBe(true);
    expect(
      await processMilestoneEmailOne({
        deliveryId: sellerMail.id,
        send: async () => {
          throw { code: 'ETIMEDOUT' };
        },
      }),
    ).toBe(true);
    const partial = await adminPool.query<{
      recipient_business_id: string;
      accepted: boolean;
      attempts: number;
      last_error: string | null;
    }>(
      `select recipient_business_id,accepted_at is not null as accepted,attempts,last_error
       from app.milestone_email_deliveries where outbox_event_id=$1`,
      [proofEvents.rows[0]!.id],
    );
    expect(
      partial.rows.find((mail) => mail.recipient_business_id === businesses[0]),
    ).toMatchObject({ accepted: true, attempts: 1 });
    expect(
      partial.rows.find((mail) => mail.recipient_business_id === businesses[1]),
    ).toMatchObject({ accepted: false, attempts: 1, last_error: 'ETIMEDOUT' });
    await adminPool.query(
      'update app.milestone_email_deliveries set available_at=now() where id=$1',
      [sellerMail.id],
    );
    expect(
      await processMilestoneEmailOne({
        deliveryId: sellerMail.id,
        send: async () => ({
          messageId: `<vt-test-${sellerMail.id}@example.test>`,
        }),
      }),
    ).toBe(true);
    expect(
      await processMilestoneEmailOne({
        deliveryId: buyerMail.id,
        send: async () => {
          throw new Error('BUYER_SHOULD_NOT_RESEND');
        },
      }),
    ).toBe(false);
    const recovered = await adminPool.query<{
      recipient_business_id: string;
      accepted: boolean;
      attempts: number;
    }>(
      `select recipient_business_id,accepted_at is not null as accepted,attempts
       from app.milestone_email_deliveries where outbox_event_id=$1`,
      [proofEvents.rows[0]!.id],
    );
    expect(
      recovered.rows.find(
        (mail) => mail.recipient_business_id === businesses[0],
      ),
    ).toMatchObject({ accepted: true, attempts: 1 });
    expect(
      recovered.rows.find(
        (mail) => mail.recipient_business_id === businesses[1],
      ),
    ).toMatchObject({ accepted: true, attempts: 2 });
    const repeat = await generate(0);
    expect(repeat.status).toBe(200);
    expect(await repeat.json()).toMatchObject({
      replayed: true,
      data: { id: proof.id, version: 1 },
    });
    expect(
      (
        await adminPool.query(
          "select 1 from app.outbox_events where kind='E_POD_AVAILABLE' and aggregate_id=$1",
          [consignments[0]],
        )
      ).rowCount,
    ).toBe(1);
    const pdf = await fixtureFetch(`${proofUrl}/${proof.id}/pdf`, {
      headers: { 'x-test-actor': '1' },
    });
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toContain('application/pdf');
    expect(
      Buffer.from(await pdf.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
    expect(
      (
        await fixtureFetch(`${proofUrl}/${proof.id}/pdf`, {
          headers: { 'x-test-actor': '2' },
        })
      ).status,
    ).toBe(404);
    const refreshed = await get(1);
    const documents = (await refreshed.json()).data.consignments[0].documents;
    expect(
      documents.find((entry: { kind: string }) => entry.kind === 'E_POD'),
    ).toMatchObject({ status: 'AVAILABLE', documentId: proof.id, version: 1 });
    const bundle = await fixtureFetch(`${endpoint}/pdf`, {
      headers: { 'x-test-actor': '0' },
    });
    expect(bundle.status, await bundle.clone().text()).toBe(200);
    expect(bundle.headers.get('content-type')).toContain('application/pdf');
    expect(
      Buffer.from(await bundle.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
    await adminPool.query(
      'update app.drivers set auth_user_id=$2 where id=$1',
      [driver, users[4]],
    );
    await adminPool.query(
      'insert into app.driver_sessions (driver_id,auth_session_id) values ($1,$2)',
      [driver, session],
    );
    await adminPool.query(
      `insert into app.vehicles (id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
       values ($1,$2,$3,$4,'OPEN',1000,10,100)`,
      [
        vehicle,
        `PACKET-VEHICLE-${vehicle}`,
        businesses[3],
        `PK${vehicle.replaceAll('-', '').slice(0, 12).toUpperCase()}`,
      ],
    );
    await adminPool.query(
      `insert into app.driver_assignments (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by)
       values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 day',$4)`,
      [trip, driver, vehicle, users[3]],
    );
    const driverPacket = await get(4);
    expect(driverPacket.status, await driverPacket.clone().text()).toBe(200);
    const driverCargo = (await driverPacket.json()).data.consignments;
    expect(driverCargo).toHaveLength(2);
    expect(driverCargo[0].documents[0]).toMatchObject({
      status: 'RESTRICTED',
      downloadUrl: null,
    });
    expect(
      (
        await fixtureFetch(`${proofUrl}/${proof.id}/pdf`, {
          headers: { 'x-test-actor': '4' },
        })
      ).status,
    ).toBe(200);
    await adminPool.query(
      `insert into app.trip_events (trip_id,actor_user_id,kind,details,created_at)
       values ($1,$2,'CONSIGNMENT_DELIVERY_CONFIRMED',$3,now()+interval '1 second')`,
      [trip, users[0], JSON.stringify({ consignmentId: consignments[0] })],
    );
    const revised = await generate(0);
    expect(revised.status, await revised.clone().text()).toBe(201);
    const revisedProof = (await revised.json()).data;
    expect(revisedProof.version).toBe(2);
    const revisedEvents = await adminPool.query<{
      payload: { documentId: string };
    }>(
      "select payload from app.outbox_events where kind='E_POD_AVAILABLE' and aggregate_id=$1 order by created_at",
      [consignments[0]],
    );
    expect(revisedEvents.rows).toHaveLength(2);
    expect(revisedEvents.rows[1]!.payload.documentId).toBe(revisedProof.id);
    if (liveMail) {
      const event = await adminPool.query<{ id: string }>(
        "select id from app.outbox_events where kind='E_POD_AVAILABLE' and aggregate_id=$1 and payload->>'documentId'=$2",
        [consignments[0], revisedProof.id],
      );
      expect(await processOne({ eventId: event.rows[0]!.id })).toBe(true);
      const deliveries = await adminPool.query<{
        id: string;
        recipient_business_id: string;
      }>(
        'select id::text,recipient_business_id from app.milestone_email_deliveries where outbox_event_id=$1',
        [event.rows[0]!.id],
      );
      expect(deliveries.rows).toHaveLength(2);
      for (const delivery of deliveries.rows) {
        expect(
          await processMilestoneEmailOne({ deliveryId: delivery.id }),
        ).toBe(true);
      }
      const accepted = await adminPool.query<{ count: number }>(
        'select count(*)::int as count from app.milestone_email_deliveries where outbox_event_id=$1 and accepted_at is not null',
        [event.rows[0]!.id],
      );
      expect(accepted.rows[0]!.count).toBe(2);
      for (const index of [0, 1])
        expect(
          await gmailInboxHas(`PACKET-CONS-${consignments[0]}`, mailbox(index)),
        ).toBe(true);
    }
    const revisedManifest = await get(0);
    const epod = (await revisedManifest.json()).data.consignments
      .find(
        (entry: { consignmentId: string }) =>
          entry.consignmentId === consignments[0],
      )
      .documents.find((entry: { kind: string }) => entry.kind === 'E_POD');
    expect(epod).toMatchObject({
      documentId: revisedProof.id,
      version: 2,
      history: [{ documentId: proof.id, version: 1, status: 'SUPERSEDED' }],
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      `delete from app.milestone_email_deliveries where outbox_event_id in
       (select id from app.outbox_events where kind='E_POD_AVAILABLE' and aggregate_id = any($1::uuid[]))`,
      [consignments],
    );
    await adminPool.query(
      "delete from app.outbox_events where kind in ('E_POD_AVAILABLE','E_POD_GENERATION_REQUESTED') and aggregate_id = any($1::uuid[])",
      [consignments],
    );
    await adminPool.query(
      'delete from app.demo_eway_bills where consignment_id = any($1::uuid[])',
      [consignments],
    );
    await adminPool.query(
      'delete from app.delivery_proof_documents where trip_id=$1',
      [trip],
    );
    await adminPool.query(
      'delete from app.delivery_handoff_codes where trip_id=$1',
      [trip],
    );
    await adminPool.query(
      'delete from app.load_event_items where load_event_id=$1',
      [unload],
    );
    await adminPool.query('delete from app.load_events where id=$1', [unload]);
    await adminPool.query('delete from app.trip_events where trip_id=$1', [
      trip,
    ]);
    await adminPool.query('delete from app.evidence_records where id=$1', [
      evidence,
    ]);
    await adminPool.query('delete from app.media_assets where id=$1', [media]);
    await adminPool.query(
      'delete from app.driver_assignments where trip_id=$1',
      [trip],
    );
    await adminPool.query(
      'delete from app.driver_sessions where driver_id=$1',
      [driver],
    );
    await adminPool.query('delete from app.drivers where id=$1', [driver]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicle]);
    await adminPool.query('delete from app.order_invoice_drafts where id=$1', [
      draft,
    ]);
    await adminPool.query(
      'delete from app.trip_consignments where trip_id=$1',
      [trip],
    );
    await adminPool.query('delete from app.trips where id=$1', [trip]);
    await adminPool.query(
      'delete from app.consignments where id = any($1::uuid[])',
      [consignments],
    );
    await adminPool.query(
      'delete from app.order_items where id = any($1::uuid[])',
      [items],
    );
    await adminPool.query('delete from app.orders where id=$1', [order]);
    await adminPool.query(
      'delete from app.product_lots where id = any($1::uuid[])',
      [lots],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id = any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.business_capabilities where business_id = any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id = any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from better_auth."user" where id = any($1::text[])',
      [users],
    );
  }
}, 120_000);

import {
  createDocumentTranslator,
  translateDocumentNotice,
} from '../document-copy.js';
import {
  requestPresentationLanguage,
  resolvePresentationLanguage,
  presentationLocales,
} from '../presentation-language.js';
import { config } from '../config.js';
import { tripRoadRecord, printableBookedGate } from '../trip-road-record.js';
import { createHash } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { PDFDocument } from 'pdf-lib';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';
import { requireDriver } from './fleet.js';
import {
  renderDeliveryProofPdf,
  renderPacketCoverPdf,
} from '../delivery-proof-pdf.js';
import { renderInvoiceDraftPdf } from '../invoice-pdf.js';
import { createDeliveryProofDocument } from '../delivery-proof-document.js';

const router = Router();
const uuid = z.uuid();

type DocumentEntry = {
  kind: 'INVOICE_DRAFT' | 'E_WAY_BILL' | 'LR_BILTY' | 'E_POD';
  status:
    | 'AVAILABLE_DRAFT'
    | 'AVAILABLE'
    | 'MISSING'
    | 'SIMULATED'
    | 'EXPIRED_SIMULATION'
    | 'RESTRICTED'
    | 'PENDING_HANDOFF'
    | 'UNDECIDED'
    | 'NOT_REQUIRED'
    | 'UPLOAD_PENDING'
    | 'PARTY_SUPPLIED'
    | 'MANUALLY_REVIEWED'
    | 'EXPIRED'
    | 'REJECTED'
    | 'CANCELLED';
  source:
    | 'SELLER_DRAFT'
    | 'SIMULATION'
    | 'CONFIRMED_HANDOFF'
    | 'PARTY_SUPPLIED'
    | 'NONE';
  official: false;
  issuerBusinessId: string | null;
  version: number | null;
  documentId: string | null;
  expiresAt: string | null;
  downloadUrl: string | null;
  notice: string;
  history?: {
    documentId: string;
    version: number;
    status: 'SUPERSEDED_DRAFT' | 'OTHER_KIND_DRAFT' | 'SUPERSEDED';
    downloadUrl: string;
  }[];
};

async function manifest(
  actor: AuthedRequest['actor'],
  tripId: string,
  requestedConsignmentId?: string,
) {
  const trip = await pool.query<{
    id: string;
    owner_business_id: string;
    version: number;
  }>('select id,owner_business_id,version from app.trips where id=$1', [
    tripId,
  ]);
  if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
  const membership = await pool.query<{ business_id: string }>(
    `select m.business_id from app.business_memberships m join app.businesses b on b.id=m.business_id
     where m.auth_user_id=$1 and m.status='ACTIVE' and b.status='ACTIVE'`,
    [actor.userId],
  );
  const businessIds = new Set(membership.rows.map((row) => row.business_id));
  const fleet = businessIds.has(trip.rows[0].owner_business_id);
  const driver = await pool.query<{ id: string }>(
    'select id from app.drivers where auth_user_id=$1',
    [actor.userId],
  );
  let assignedDriver = false;
  if (driver.rows[0] && !fleet && businessIds.size === 0) {
    const bound = await requireDriver(actor, false);
    const assignment = await pool.query(
      `select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2
       and status in ('PENDING_ACK','ACKNOWLEDGED','COMPLETED')`,
      [tripId, bound.id],
    );
    assignedDriver = Boolean(assignment.rowCount);
  }
  const cargo = await pool.query<{
    id: string;
    public_ref: string;
    order_id: string;
    seller_business_id: string;
    status: string;
    origin: unknown;
    destination: unknown;
  }>(
    `select c.id,c.public_ref,c.order_id,c.seller_business_id,c.status,c.origin,c.destination
     from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
     where tc.trip_id=$1 order by c.public_ref,c.id`,
    [tripId],
  );
  const visible = [];
  for (const row of cargo.rows) {
    if (
      requestedConsignmentId !== undefined &&
      row.id !== requestedConsignmentId
    )
      continue;
    const order = await pool.query<{ buyer_business_id: string }>(
      'select buyer_business_id from app.orders where id=$1',
      [row.order_id],
    );
    const buyerBusinessId = order.rows[0]?.buyer_business_id ?? null;
    if (
      fleet ||
      assignedDriver ||
      businessIds.has(row.seller_business_id) ||
      (buyerBusinessId && businessIds.has(buyerBusinessId))
    ) {
      visible.push({ ...row, buyer_business_id: buyerBusinessId });
    }
  }
  if (!visible.length)
    throw new ApiError(404, 'NOT_FOUND', 'No accessible consignment on trip');
  const tripCargoCount = await pool.query<{ count: string }>(
    'select count(*)::text as count from app.trip_consignments where trip_id=$1',
    [tripId],
  );
  const single = tripCargoCount.rows[0]?.count === '1';
  const consignments = [];
  for (const row of visible) {
    const commercialParty =
      businessIds.has(row.seller_business_id) ||
      (row.buyer_business_id !== null &&
        businessIds.has(row.buyer_business_id));
    const invoice = commercialParty
      ? await pool.query<{
          id: string;
          version: number;
          seller_business_id: string;
          kind: string;
        }>(
          `select id,version,seller_business_id,kind from app.order_invoice_drafts
       where order_id=$1 and seller_business_id=$2
       order by case kind when 'COMMERCIAL' then 0 else 1 end,version desc limit 100`,
          [row.order_id, row.seller_business_id],
        )
      : null;
    const draft = invoice?.rows[0];
    const eway = await pool.query<{
      id: string;
      valid_until: string;
      status: string;
    }>(
      'select id,valid_until,status from app.demo_eway_bills where consignment_id=$1',
      [row.id],
    );
    const simulation = eway.rows[0];
    const ewayDecision = await pool.query<{
      applicability: string;
      version: number;
    }>(
      'select applicability,version from app.eway_decisions where consignment_id=$1',
      [row.id],
    );
    const partyBill = await pool.query<{
      id: string;
      status: string;
      valid_until: string;
    }>(
      `select id,status,valid_until from app.eway_bill_records where consignment_id=$1
       and decision_version=$2 and status<>'CANCELLED' order by created_at desc,id desc limit 1`,
      [row.id, ewayDecision.rows[0]?.version ?? -1],
    );
    const partyRecord = partyBill.rows[0];
    const confirmed = await pool.query<{ id: string }>(
      `select id from app.delivery_handoff_codes where trip_id=$1
       and (consignment_id=$2 or ($3 and consignment_id is null)) and consumed_at is not null
       order by consumed_at desc limit 1`,
      [tripId, row.id, single],
    );
    const proof = await pool.query<{ id: string; version: number }>(
      `select id,version from app.delivery_proof_documents where trip_id=$1 and consignment_id=$2
       order by version desc limit 100`,
      [tripId, row.id],
    );
    const invoiceEntry: DocumentEntry = !commercialParty
      ? {
          kind: 'INVOICE_DRAFT',
          status: 'RESTRICTED',
          source: 'NONE',
          official: false,
          issuerBusinessId: null,
          version: null,
          documentId: null,
          expiresAt: null,
          downloadUrl: null,
          notice:
            'Commercial invoice drafts are visible only to the buyer and seller.',
        }
      : draft
        ? {
            kind: 'INVOICE_DRAFT',
            status: 'AVAILABLE_DRAFT',
            source: 'SELLER_DRAFT',
            official: false,
            issuerBusinessId: draft.seller_business_id,
            version: draft.version,
            documentId: draft.id,
            expiresAt: null,
            downloadUrl: `/api/v1/orders/${row.order_id}/invoice-drafts/${draft.id}/pdf`,
            notice: 'Seller-authored draft; not an issued tax invoice.',
            history:
              invoice?.rows.slice(1).map((previous) => ({
                documentId: previous.id,
                version: previous.version,
                status:
                  previous.kind === draft.kind
                    ? 'SUPERSEDED_DRAFT'
                    : 'OTHER_KIND_DRAFT',
                downloadUrl: `/api/v1/orders/${row.order_id}/invoice-drafts/${previous.id}/pdf`,
              })) ?? [],
          }
        : {
            kind: 'INVOICE_DRAFT',
            status: 'MISSING',
            source: 'NONE',
            official: false,
            issuerBusinessId: null,
            version: null,
            documentId: null,
            expiresAt: null,
            downloadUrl: null,
            notice: 'Seller has not created an invoice draft.',
          };
    const ewayExpired =
      simulation &&
      (simulation.status !== 'SIMULATED' ||
        new Date(simulation.valid_until) <= new Date());
    const partyStatus = !ewayDecision.rows[0]
      ? 'UNDECIDED'
      : ewayDecision.rows[0].applicability === 'NOT_REQUIRED'
        ? 'NOT_REQUIRED'
        : !partyRecord
          ? 'MISSING'
          : new Date(partyRecord.valid_until) <= new Date()
            ? 'EXPIRED'
            : (partyRecord.status as DocumentEntry['status']);
    const entries: DocumentEntry[] = [
      invoiceEntry,
      {
        kind: 'E_WAY_BILL',
        status: ewayDecision.rows[0]
          ? partyStatus
          : simulation
            ? ewayExpired
              ? 'EXPIRED_SIMULATION'
              : 'SIMULATED'
            : 'UNDECIDED',
        source: partyRecord
          ? 'PARTY_SUPPLIED'
          : simulation
            ? 'SIMULATION'
            : 'NONE',
        official: false,
        issuerBusinessId: null,
        version: null,
        documentId: partyRecord?.id ?? simulation?.id ?? null,
        expiresAt: partyRecord?.valid_until ?? simulation?.valid_until ?? null,
        downloadUrl:
          partyRecord && partyRecord.status !== 'UPLOAD_PENDING'
            ? `/api/v1/consignments/${row.id}/eway/${partyRecord.id}/download`
            : null,
        notice: partyRecord
          ? 'Party-supplied portal record. Manual review is not government verification.'
          : simulation
            ? 'Simulation only. Invalid for transport inspection.'
            : ewayDecision.rows[0]?.applicability === 'NOT_REQUIRED'
              ? 'Seller recorded that no e-way bill is required for this consignment.'
              : 'Seller must decide applicability and supply a current bill if required.',
      },
      {
        kind: 'LR_BILTY',
        status: 'MISSING',
        source: 'NONE',
        official: false,
        issuerBusinessId: null,
        version: null,
        documentId: null,
        expiresAt: null,
        downloadUrl: null,
        notice: 'Carrier has not issued an LR/Bilty.',
      },
      {
        kind: 'E_POD',
        status: proof.rows[0]
          ? 'AVAILABLE'
          : confirmed.rowCount && row.status === 'DELIVERED'
            ? 'MISSING'
            : 'PENDING_HANDOFF',
        source:
          proof.rows[0] || (confirmed.rowCount && row.status === 'DELIVERED')
            ? 'CONFIRMED_HANDOFF'
            : 'NONE',
        official: false,
        issuerBusinessId: null,
        version: proof.rows[0]?.version ?? null,
        documentId: proof.rows[0]?.id ?? null,
        expiresAt: null,
        downloadUrl: proof.rows[0]
          ? `/api/v1/trips/${tripId}/consignments/${row.id}/epod/${proof.rows[0].id}/pdf`
          : null,
        notice: proof.rows[0]
          ? `${config.APP_NAME} proof of buyer-confirmed delivery; not a government-issued document.`
          : confirmed.rowCount && row.status === 'DELIVERED'
            ? 'Delivery is confirmed; e-POD generation is pending.'
            : 'Buyer sign-off and handoff evidence are required.',
        history: proof.rows.slice(1).map((previous) => ({
          documentId: previous.id,
          version: previous.version,
          status: 'SUPERSEDED',
          downloadUrl: `/api/v1/trips/${tripId}/consignments/${row.id}/epod/${previous.id}/pdf`,
        })),
      },
    ];
    consignments.push({
      consignmentId: row.id,
      consignmentRef: row.public_ref,
      bookedOrigin: row.origin,
      bookedDestination: row.destination,
      documents: entries,
    });
  }
  const savedLegs =
    fleet || assignedDriver
      ? await pool.query(
          'select sequence,source,distance_m,duration_seconds,road_provider,road_profile,road_observed_at,route_version from app.route_legs where trip_id=$1 order by sequence',
          [tripId],
        )
      : null;
  // Commercial parties receive only their visible booked gates, never other pooled cargo's route.
  const road = savedLegs
    ? tripRoadRecord(savedLegs.rows, trip.rows[0].version)
    : null;
  const currentTrip = await pool.query(
    'select version from app.trips where id=$1',
    [tripId],
  );
  if (currentTrip.rows[0]?.version !== trip.rows[0].version)
    throw new ApiError(
      409,
      'STALE_TRIP',
      'Trip changed while building document provenance. Refresh the packet.',
    );
  const revision = createHash('sha256')
    .update(JSON.stringify({ consignments, road }))
    .digest('hex');
  return {
    tripId,
    revision,
    generatedAt: new Date().toISOString(),
    road,
    consignments,
  };
}

router.get(
  '/trips/:tripId/document-packet',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const data = await manifest(actor, tripId);
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data });
  }),
);

const packetPdf = asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const tripId = parse(uuid, request.params.tripId);
  const consignmentId =
    request.params.consignmentId === undefined
      ? undefined
      : parse(uuid, request.params.consignmentId);
  const packet = await manifest(actor, tripId, consignmentId);
  const language = requestPresentationLanguage.getStore();
  const t = createDocumentTranslator(language);
  if (packet.consignments.length > 50)
    throw new ApiError(
      413,
      'PACKET_TOO_LARGE',
      'Print at most 50 consignments at once',
    );
  const cover = [
    t('packetTitle', { brand: config.APP_NAME }),
    t('trip', { ref: tripId }),
    t('revision', { version: packet.revision }),
    t('privateRecord'),
    t('ewayNotice'),
    '',
  ];
  if (packet.road) {
    cover.push(
      t('roadData', {
        status: packet.road.status,
        version: packet.road.tripVersion,
      }),
    );
    cover.push(
      packet.road.distanceM == null
        ? t('noDistance')
        : t('directedDistance', {
            distance: (packet.road.distanceM / 1000).toFixed(2),
          }),
    );
    for (const leg of packet.road.legs)
      cover.push(
        leg.authoritative
          ? t('roadLeg', {
              number: leg.sequence + 1,
              distance: leg.distanceM,
              provider: leg.provider,
              profile: leg.profile,
              at: leg.observedAt,
              version: leg.routeVersion ?? t('notSupplied'),
            })
          : t('roadLegUnavailable', {
              number: leg.sequence + 1,
              source: leg.source,
            }),
      );
    cover.push(
      t('roadSafety') +
        ' Data © Geoapify / Openrouteservice, © OpenStreetMap contributors.',
      '',
    );
  }
  for (const cargo of packet.consignments) {
    cover.push(
      t('consignment', { ref: cargo.consignmentRef }),
      t('bookedPickup', {
        address: printableBookedGate(cargo.bookedOrigin, language),
      }),
      t('bookedDelivery', {
        address: printableBookedGate(cargo.bookedDestination, language),
      }),
    );
    for (const entry of cargo.documents)
      cover.push(
        t('entry', {
          kind: entry.kind,
          status: entry.status,
          notice: translateDocumentNotice(
            entry.notice,
            language,
            config.APP_NAME,
          ),
        }),
      );
    cover.push('');
  }
  const bundle = await PDFDocument.create();
  bundle.setLanguage(
    presentationLocales[resolvePresentationLanguage(language)],
  );
  const append = async (bytes: Uint8Array) => {
    const document = await PDFDocument.load(bytes);
    for (const page of await bundle.copyPages(
      document,
      document.getPageIndices(),
    ))
      bundle.addPage(page);
  };
  await append(await renderPacketCoverPdf(cover));
  for (const cargo of packet.consignments)
    for (const entry of cargo.documents) {
      if (!entry.documentId || !entry.downloadUrl) continue;
      if (entry.kind === 'INVOICE_DRAFT') {
        const draft = await pool.query(
          'select snapshot,version from app.order_invoice_drafts where id=$1',
          [entry.documentId],
        );
        if (draft.rows[0])
          await append(
            await renderInvoiceDraftPdf(
              draft.rows[0].snapshot,
              Number(draft.rows[0].version),
            ),
          );
      } else if (entry.kind === 'E_POD') {
        const proof = await pool.query(
          'select snapshot,version from app.delivery_proof_documents where id=$1',
          [entry.documentId],
        );
        if (proof.rows[0])
          await append(
            await renderDeliveryProofPdf(
              proof.rows[0].snapshot,
              Number(proof.rows[0].version),
            ),
          );
      }
    }
  response.setHeader('Content-Type', 'application/pdf');
  response.setHeader(
    'Content-Disposition',
    `attachment; filename="${consignmentId ? `vt-packet-${consignmentId}` : `vt-trip-packet-${tripId}`}.pdf"`,
  );
  response.setHeader('Cache-Control', 'private, no-store');
  response.send(Buffer.from(await bundle.save()));
});
router.get('/trips/:tripId/document-packet/pdf', packetPdf);
router.get(
  '/trips/:tripId/consignments/:consignmentId/document-packet/pdf',
  packetPdf,
);

router.get(
  '/trips/:tripId/consignments/:consignmentId/document-packet',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const consignmentId = parse(uuid, request.params.consignmentId);
    const data = await manifest(actor, tripId, consignmentId);
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data });
  }),
);

router.post(
  '/trips/:tripId/consignments/:consignmentId/epod',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const consignmentId = parse(uuid, request.params.consignmentId);
    await manifest(actor, tripId, consignmentId);
    const document = await transaction((client) =>
      createDeliveryProofDocument(client, tripId, consignmentId, actor.userId),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response
      .status(document.created ? 201 : 200)
      .json({ data: document.row, replayed: !document.created });
  }),
);

router.get(
  '/trips/:tripId/consignments/:consignmentId/epod/:documentId/pdf',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const consignmentId = parse(uuid, request.params.consignmentId);
    const documentId = parse(uuid, request.params.documentId);
    await manifest(actor, tripId, consignmentId);
    const result = await pool.query(
      `select snapshot,version from app.delivery_proof_documents
     where id=$1 and trip_id=$2 and consignment_id=$3`,
      [documentId, tripId, consignmentId],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Delivery proof not found');
    const bytes = await renderDeliveryProofPdf(
      result.rows[0].snapshot,
      Number(result.rows[0].version),
    );
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="vt-epod-${documentId}.pdf"`,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(Buffer.from(bytes));
  }),
);

export default router;

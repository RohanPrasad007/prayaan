import {
  assertVendorSession,
  vendorSessionGeneration,
  notifyVendorSessionLost,
} from '@/lib/session-boundary';
import { z } from 'zod';
import { vtFetch } from '@/lib/api-client';
const uuid = z.uuid();
const history = z.object({
  documentId: uuid,
  version: z.number().int().positive(),
  status: z.enum(['SUPERSEDED_DRAFT', 'OTHER_KIND_DRAFT', 'SUPERSEDED']),
  downloadUrl: z.string(),
});
const entry = z.object({
  kind: z.enum(['INVOICE_DRAFT', 'LR_BILTY', 'E_WAY_BILL', 'E_POD']),
  status: z.enum([
    'AVAILABLE_DRAFT',
    'AVAILABLE',
    'MISSING',
    'SIMULATED',
    'EXPIRED_SIMULATION',
    'RESTRICTED',
    'PENDING_HANDOFF',
    'UNDECIDED',
    'NOT_REQUIRED',
    'UPLOAD_PENDING',
    'PARTY_SUPPLIED',
    'MANUALLY_REVIEWED',
    'EXPIRED',
    'REJECTED',
    'CANCELLED',
  ]),
  source: z.enum([
    'SELLER_DRAFT',
    'SIMULATION',
    'CONFIRMED_HANDOFF',
    'PARTY_SUPPLIED',
    'NONE',
  ]),
  official: z.literal(false),
  issuerBusinessId: uuid.nullable(),
  version: z.number().int().positive().nullable(),
  documentId: uuid.nullable(),
  expiresAt: z.string().nullable(),
  downloadUrl: z.string().nullable(),
  notice: z.string(),
  history: z.array(history).optional(),
});
const packet = z.object({
  tripId: uuid,
  revision: z.string().min(1),
  generatedAt: z.string(),
  consignments: z.array(
    z.object({
      consignmentId: uuid,
      consignmentRef: z.string(),
      documents: z.array(entry),
    }),
  ),
});
export type PacketEntry = z.infer<typeof entry>;
export type DocumentPacket = z.infer<typeof packet>;
export type DocumentContext = {
  tripId: string;
  consignmentId: string;
  orderId: string;
};
export const packetPath = (c: DocumentContext) =>
  `/api/v1/trips/${c.tripId}/consignments/${c.consignmentId}/document-packet`;
export function documentPath(
  c: DocumentContext,
  kind: PacketEntry['kind'],
  id: string,
) {
  if (!uuid.safeParse(id).success) return null;
  if (kind === 'INVOICE_DRAFT')
    return `/api/v1/orders/${c.orderId}/invoice-drafts/${id}/pdf`;
  if (kind === 'E_POD')
    return `/api/v1/trips/${c.tripId}/consignments/${c.consignmentId}/epod/${id}/pdf`;
  if (kind === 'E_WAY_BILL')
    return `/api/v1/consignments/${c.consignmentId}/eway/${id}/download`;
  return null;
}
// Only paths for this displayed order/cargo are accepted. Never navigate a raw manifest URL.
export function availableDocument(c: DocumentContext, e: PacketEntry) {
  if (
    !e.documentId ||
    !e.downloadUrl ||
    ![
      'AVAILABLE',
      'AVAILABLE_DRAFT',
      'PARTY_SUPPLIED',
      'MANUALLY_REVIEWED',
    ].includes(e.status)
  )
    return null;
  const expected = documentPath(c, e.kind, e.documentId);
  if (e.source === 'SIMULATION' || e.downloadUrl !== expected) return null;
  if (
    e.expiresAt &&
    (!Number.isFinite(Date.parse(e.expiresAt)) ||
      Date.parse(e.expiresAt) <= Date.now())
  )
    return null;
  return expected;
}
export const documentsService = {
  async read(c: DocumentContext): Promise<DocumentPacket> {
    const body = await vtFetch(packetPath(c), { cache: 'no-store' });
    const parsed = packet.safeParse(body.data);
    if (
      !parsed.success ||
      parsed.data.tripId !== c.tripId ||
      parsed.data.consignments.length !== 1 ||
      parsed.data.consignments[0]?.consignmentId !== c.consignmentId
    )
      throw Error(
        'The document packet does not match this consignment. Refresh before opening documents.',
      );
    const kinds = parsed.data.consignments[0].documents.map((d) => d.kind);
    if (new Set(kinds).size !== 4)
      throw Error(
        'The document packet is incomplete. Refresh before opening documents.',
      );
    return parsed.data;
  },
  async file(c: DocumentContext, path: string, eway = false) {
    const generation = vendorSessionGeneration();
    if (
      ![c.tripId, c.consignmentId, c.orderId].every(
        (id) => uuid.safeParse(id).success,
      )
    )
      throw Error('Document context is invalid.');
    if (
      eway &&
      !new RegExp(
        `^/api/v1/consignments/${c.consignmentId}/eway/[a-f0-9-]+/download$`,
        'i',
      ).test(path)
    )
      throw Error('Evidence link does not match this consignment.');
    let url = path;
    if (eway) {
      const result = await vtFetch<{ signedReadUrl: string }>(path, {
        cache: 'no-store',
      });
      const signed = new URL(result.data.signedReadUrl);
      if (
        signed.protocol !== 'https:' ||
        signed.hostname !== 'aqziacloliklfqxvtzjj.supabase.co' ||
        signed.username ||
        signed.password ||
        !signed.pathname.startsWith('/storage/v1/object/sign/')
      )
        throw Error('Private evidence URL could not be validated.');
      url = signed.href;
    } else if (
      path !== `${packetPath(c)}/pdf` &&
      !new RegExp(
        `^/api/v1/(orders/${c.orderId}/invoice-drafts/[a-f0-9-]+/pdf|trips/${c.tripId}/consignments/${c.consignmentId}/epod/[a-f0-9-]+/pdf)$`,
        'i',
      ).test(path)
    )
      throw Error('Document link does not match this order.');
    assertVendorSession(generation);
    const response = await fetch(url, {
      credentials: eway ? 'omit' : 'include',
      headers: eway ? undefined : { 'X-VT-App': 'vendor' },
      cache: 'no-store',
      redirect: 'error',
    });
    assertVendorSession(generation);
    if (response.status === 401 && !eway) notifyVendorSessionLost(generation);
    if (!response.ok)
      throw Error(
        `Document could not be opened (${response.status}). Refresh the packet and retry.`,
      );
    const mime = response.headers.get('content-type')?.split(';')[0];
    if (!mime || !['application/pdf', 'image/jpeg', 'image/png'].includes(mime))
      throw Error('The response is not a supported document.');
    const blob = await response.blob();
    assertVendorSession(generation);
    if (blob.size === 0) throw Error('The document is empty.');
    return blob;
  },
};

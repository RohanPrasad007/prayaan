import type {
  CommercialOffer,
  NegotiatedItem,
  NegotiationThread,
} from '@/types/negotiation';
import { quantityUnits } from '@/lib/sale-units';

type Row = Record<string, any>;
function minor(value: unknown): string | null {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) return null;
  return value != null && /^\d+$/.test(String(value)) ? String(value) : null;
}
function name(value: unknown, fallback: string) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}
export function offerStatus(
  raw: unknown,
  deadline?: string,
): NegotiationThread['status'] {
  const statuses: Record<string, NegotiationThread['status']> = {
    DRAFT: 'draft',
    OPEN: 'open',
    COUNTERED: 'countered',
    ACCEPTED: 'accepted',
    REJECTED: 'rejected',
    WITHDRAWN: 'withdrawn',
    EXPIRED: 'expired',
  };
  const status = statuses[String(raw).toUpperCase()] ?? 'unknown';
  return ['open', 'countered'].includes(status) &&
    deadline &&
    Number.isFinite(Date.parse(deadline)) &&
    Date.parse(deadline) <= Date.now()
    ? 'expired'
    : status;
}
export function projectOffer(raw: Row): NegotiationThread {
  if (
    !raw ||
    typeof raw.id !== 'string' ||
    typeof raw.buyer_business_id !== 'string' ||
    typeof raw.seller_business_id !== 'string'
  )
    throw Error('Trade participant details are incomplete.');
  const metadata: Array<Row> = Array.isArray(raw.items) ? raw.items : [];
  const products = (
    metadata.length
      ? metadata
      : [
          {
            lot_id: raw.lot_id,
            lot_title: raw.lot_title,
            unit_code: raw.unit_code,
          },
        ]
  ).map((item) => ({
    lotId: String(item.lot_id ?? ''),
    title: name(item.lot_title, 'Product details unavailable'),
    unit: name(item.unit_code, 'Unit unavailable'),
  }));
  const version = Number(raw.version ?? raw.versionNumber),
    validVersion =
      Number.isInteger(version) && version > 0 ? version : undefined;
  const deadline =
      typeof raw.valid_until === 'string' ? raw.valid_until : undefined,
    status = offerStatus(raw.status, deadline);
  const buyerName = name(raw.buyer_business_name, 'Business name unavailable'),
    sellerName = name(raw.seller_business_name, 'Business name unavailable');
  function lines(snapshot: Row, current: boolean): NegotiatedItem[] {
    const rows: Array<Row> = Array.isArray(snapshot.items)
      ? snapshot.items
      : [];
    if (
      rows.length < 1 ||
      rows.length > 20 ||
      new Set(rows.map((i) => i.lotId)).size !== rows.length ||
      !rows.some((i) => i.lotId === raw.lot_id)
    )
      return [];
    const result: NegotiatedItem[] = [];
    for (const item of rows) {
      const price = minor(item.unitPriceMinor),
        total = minor(item.lineTotalMinor);
      let q: bigint;
      try {
        q = quantityUnits(item.quantity);
      } catch {
        return [];
      }
      if (
        q <= 0n ||
        !price ||
        !total ||
        typeof item.lotId !== 'string' ||
        (BigInt(price) * q + 5000n) / 10000n !== BigInt(total)
      )
        return [];
      const meta = metadata.find((m) => m.lot_id === item.lotId);
      const snapshotUnit =
        typeof item.unitCode === 'string' && item.unitCode.trim()
          ? item.unitCode
          : undefined;
      result.push({
        lotId: item.lotId,
        title: name(
          item.title ?? meta?.lot_title,
          'Product details unavailable',
        ),
        unit:
          snapshotUnit ??
          (current
            ? name(meta?.unit_code, 'Unit unavailable')
            : 'Unit unavailable'),
        unitSource: snapshotUnit
          ? 'snapshot'
          : current && meta?.unit_code
            ? 'current'
            : 'unknown',
        quantity: String(item.quantity),
        unitPriceMinor: price,
        lineTotalMinor: total,
      });
    }
    const sum = result.reduce((n, i) => n + BigInt(i.lineTotalMinor), 0n),
      total = minor(snapshot.totalMinor);
    return total !== null && sum === BigInt(total) ? result : [];
  }
  const available = (items: NegotiatedItem[]) =>
    items.length > 0 && items.every((i) => i.unitSource === 'snapshot');
  const versions: Array<Row> = Array.isArray(raw.versions) ? raw.versions : [];
  const acceptedId =
    typeof raw.accepted_version_id === 'string'
      ? raw.accepted_version_id
      : undefined;
  const offers: CommercialOffer[] = versions.map((ver) => {
    const current = Number(ver.version_number) === validVersion,
      snapshot = ver.terms_snapshot ?? {},
      items = lines(snapshot, current);
    const senderRole =
      ver.proposed_by_business_id === raw.seller_business_id
        ? 'seller'
        : 'buyer';
    const state: CommercialOffer['status'] =
      ver.id === acceptedId
        ? 'accepted'
        : !current
          ? 'countered'
          : status === 'rejected'
            ? 'rejected'
            : status === 'withdrawn'
              ? 'withdrawn'
              : status === 'expired'
                ? 'expired'
                : 'pending';
    const single = items.length === 1 ? items[0] : undefined;
    return {
      id: String(ver.id),
      threadId: raw.id,
      senderId: ver.proposed_by_business_id,
      senderName: senderRole === 'seller' ? sellerName : buyerName,
      senderRole,
      items,
      termsAvailable: available(items),
      version: Number(ver.version_number),
      expectedVersion: Number(ver.version_number),
      proposedPricePerUnit: single ? Number(single.unitPriceMinor) / 100 : 0,
      proposedQuantity: single ? Number(single.quantity) : 0,
      unit: single?.unit ?? 'Multiple / unavailable units',
      totalMinor: minor(snapshot.totalMinor) ?? undefined,
      paymentTerms:
        'Payment policy is confirmed on the priced order; no bank credit or escrow is implied.',
      notes:
        typeof snapshot.message === 'string' ? snapshot.message : undefined,
      validUntil: snapshot.validUntil ?? deadline ?? '',
      status: state,
      createdAt: ver.created_at,
    };
  });
  const selectedSnapshot =
    raw.termsSnapshot ??
    raw.terms_snapshot ??
    versions.find((v) => v.id === acceptedId)?.terms_snapshot ??
    versions.find((v) => Number(v.version_number) === validVersion)
      ?.terms_snapshot ??
    {};
  const currentItems = lines(selectedSnapshot, true);
  const acceptedOffer = acceptedId
    ? offers.find((o) => o.id === acceptedId)
    : undefined;
  const acceptedItems =
    acceptedOffer?.items ??
    (!versions.length &&
    acceptedId &&
    raw.termsVersionId === acceptedId &&
    raw.termsSnapshot
      ? currentItems
      : []);
  const acceptedAvailable =
    status === 'accepted' && acceptedId && available(acceptedItems);
  const acceptedTotal = acceptedAvailable
    ? acceptedItems
        .reduce((sum, i) => sum + BigInt(i.lineTotalMinor), 0n)
        .toString()
    : undefined;
  const payment = raw.advancePaymentRecord,
    amount = minor(payment?.amount_minor),
    cancelled = raw.orderStatus === 'CANCELLED';
  const receipt =
    payment &&
    typeof payment.id === 'string' &&
    typeof payment.status === 'string' &&
    amount !== null
      ? {
          id: payment.id,
          status: payment.status,
          amountMinor: amount,
          simulated: payment.demo === true || payment.status.endsWith('_DEMO'),
          reference:
            typeof payment.transaction_reference === 'string'
              ? payment.transaction_reference
              : null,
        }
      : undefined;
  const paid = Boolean(
    status === 'accepted' &&
    typeof raw.orderId === 'string' &&
    !cancelled &&
    receipt?.simulated &&
    receipt.status === 'SUCCEEDED_DEMO' &&
    raw.paymentStatus === 'ADVANCE_PAID_DEMO' &&
    minor(raw.orderAdvanceDueMinor) !== null &&
    amount === minor(raw.orderAdvanceDueMinor),
  );
  const messages = (Array.isArray(raw.messages) ? raw.messages : []).map(
    (m: Row) => ({
      type: 'chat',
      id: m.id,
      threadId: raw.id,
      senderId: m.sender_business_id,
      senderRole:
        m.sender_business_id === raw.seller_business_id
          ? ('seller' as const)
          : ('buyer' as const),
      senderName:
        m.sender_business_id === raw.seller_business_id
          ? sellerName
          : buyerName,
      text: typeof m.message === 'string' ? m.message : 'Message unavailable',
      content: typeof m.message === 'string' ? m.message : undefined,
      createdAt: m.created_at,
    }),
  );
  for (const response of Array.isArray(raw.responses) ? raw.responses : []) {
    if (
      response.responder_business_id !== raw.buyer_business_id &&
      response.responder_business_id !== raw.seller_business_id
    )
      continue;
    messages.push({
      type: 'commercial_response',
      id: `response:${response.id}`,
      threadId: raw.id,
      senderId: response.responder_business_id,
      senderRole:
        response.responder_business_id === raw.seller_business_id
          ? 'seller'
          : 'buyer',
      senderName:
        response.responder_business_id === raw.seller_business_id
          ? sellerName
          : buyerName,
      text: `${String(response.response_type)} · revision ${String(response.version_number)}${typeof response.message === 'string' && response.message ? ` · ${response.message}` : ''}`,
      content: undefined,
      createdAt: response.created_at,
    });
  }
  messages.sort(
    (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt),
  );
  return {
    id: raw.id,
    listingId: raw.lot_id,
    productTitle: products[0]?.title ?? 'Product details unavailable',
    products,
    buyerId: raw.buyer_business_id,
    buyerName,
    sellerId: raw.seller_business_id,
    sellerName,
    originalListingAskingPrice: 0,
    unit: products.length === 1 ? products[0].unit : 'Multiple sale units',
    status,
    rawStatus: String(raw.status ?? ''),
    version: validVersion,
    validUntil: deadline,
    proposerBusinessId: raw.proposed_by_business_id,
    acceptedVersionId: acceptedId,
    currentItems,
    termsAvailable: available(currentItems),
    orderId: raw.orderId ?? undefined,
    orderPublicRef: raw.orderRef ?? undefined,
    orderStatus: raw.orderStatus ?? undefined,
    paymentStatus:
      typeof raw.paymentStatus === 'string' ? raw.paymentStatus : 'UNAVAILABLE',
    advancePaymentRecord: receipt,
    isAdvancePaid: paid,
    advanceEscrowPaid: false,
    offers,
    messages,
    acceptedTermsVersion: acceptedAvailable
      ? {
          items: acceptedItems,
          versionId: acceptedId,
          version: acceptedOffer?.version ?? validVersion,
          totalMinor: acceptedTotal,
          agreedPricePerUnit:
            acceptedItems.length === 1
              ? Number(acceptedItems[0].unitPriceMinor) / 100
              : 0,
          agreedQuantity:
            acceptedItems.length === 1 ? Number(acceptedItems[0].quantity) : 0,
          totalAgreedAmount: Number(acceptedTotal) / 100,
          acceptedAt: raw.updated_at,
          offerId: raw.id,
        }
      : undefined,
    createdAt: raw.created_at ?? '',
    updatedAt: raw.updated_at ?? '',
  };
}

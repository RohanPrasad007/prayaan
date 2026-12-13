import type { RFQItem, RFQQuote, RequestForQuote } from '@/types/negotiation';
import { minorToRupees } from '@/lib/money-adapter';
import { rfqLineMinor } from './amounts';

export function projectRfq(r: any, rawBids: any[]): RequestForQuote {
  if (
    !r?.id ||
    !Array.isArray(r.items) ||
    !r.items.length ||
    r.items.length > 50
  )
    throw new Error('RFQ items are incomplete. Refresh before quoting.');
  const items: RFQItem[] = r.items.map((item: any) => {
    const quantity = Number(item.quantity);
    rfqLineMinor('0', quantity);
    if (!item.id || !item.title?.trim() || !item.unit_code)
      throw new Error('RFQ item identity, title or unit is incomplete.');
    return {
      id: item.id,
      title: item.title,
      quantity,
      unit: item.unit_code,
      lotId: item.lot_id || undefined,
      variety: item.specifications?.variety,
      specifications: item.specifications || {},
    };
  });
  if (new Set(items.map((i) => i.id)).size !== items.length)
    throw new Error('RFQ item identities are duplicated.');
  const bids: RFQQuote[] = rawBids.map((bid) => {
    if (!bid.id || !bid.seller_business_id)
      throw new Error('Quotation identity is incomplete.');
    if (
      !Array.isArray(bid.items) ||
      bid.items.length !== items.length ||
      new Set(bid.items.map((i: any) => i.rfq_item_id)).size !== items.length
    )
      throw new Error(
        'The RFQ bid must contain every requested item exactly once.',
      );
    const lines = items.map((item) => {
      const raw = bid.items.find((line: any) => line.rfq_item_id === item.id);
      if (!raw) throw new Error('The RFQ bid is missing its quoted item.');
      const quantity = Number(raw.quantity),
        unitPriceMinor = String(raw.unit_price_minor);
      if (
        quantity > item.quantity ||
        !/^\d+$/.test(unitPriceMinor) ||
        BigInt(unitPriceMinor) > BigInt(Number.MAX_SAFE_INTEGER)
      )
        throw new Error('The RFQ bid has an invalid price or quantity.');
      const lineTotalMinor = rfqLineMinor(unitPriceMinor, quantity);
      if (
        raw.line_total_minor != null &&
        String(raw.line_total_minor) !== lineTotalMinor
      )
        throw new Error(
          'Quoted line total does not match its price and quantity.',
        );
      return {
        rfqItemId: item.id,
        title: item.title,
        unit: item.unit,
        quantity,
        unitPriceMinor,
        lineTotalMinor,
      };
    });
    const totalMinor = lines
      .reduce((sum, line) => sum + BigInt(line.lineTotalMinor), 0n)
      .toString();
    if (bid.total_minor != null && String(bid.total_minor) !== totalMinor)
      throw new Error(
        'Quotation total does not match its complete item breakdown.',
      );
    const first = lines[0];
    return {
      id: bid.id,
      rfqId: r.id,
      sellerId: bid.seller_business_id,
      sellerBusinessName:
        bid.seller_business_name || 'Supplier name unavailable',
      offeredPricePerUnit: minorToRupees(first.unitPriceMinor),
      offeredPricePerUnitMinor: Number(first.unitPriceMinor),
      offeredQuantity: first.quantity,
      unit: first.unit,
      originLocation:
        bid.origin_location?.address ||
        bid.origin_location?.city ||
        'Not specified',
      validityDays: Math.max(
        0,
        Math.ceil(
          (Date.parse(bid.valid_until) - Date.parse(bid.created_at)) / 86400000,
        ),
      ),
      validUntil: bid.valid_until,
      isDirectlyComparable: lines.every(
        (line, index) => line.quantity === items[index].quantity,
      ),
      status: bid.status.toLowerCase(),
      submittedAt: bid.created_at,
      items: lines,
      totalMinor,
    };
  });
  const first = items[0],
    specs = first.specifications || {};
  const gate =
    specs.deliveryGate && typeof specs.deliveryGate === 'object'
      ? (specs.deliveryGate as Record<string, unknown>)
      : {};
  return {
    id: r.id,
    buyerId: r.buyer_business_id,
    buyerBusinessName: r.buyer_business_name || 'Buyer business',
    commodity:
      items.length === 1 ? first.title : `${items.length} requested items`,
    referenceLotId: items.length === 1 ? first.lotId : undefined,
    variety: items.length === 1 ? first.variety : undefined,
    targetQuantity: items.length === 1 ? first.quantity : 0,
    unit: items.length === 1 ? first.unit : '',
    deliveryDestination:
      (typeof gate.address === 'string' ? gate.address : undefined) ||
      (typeof gate.city === 'string' ? gate.city : undefined) ||
      String(specs.deliveryDestination || 'Not specified'),
    targetFulfillmentDate: String(specs.targetFulfillmentDate || ''),
    submissionDeadline: r.response_due_at,
    preferredTerms: specs.preferredTerms as string | undefined,
    status: r.status.toLowerCase(),
    bids,
    awardedBidId: r.awarded_bid_id || undefined,
    createdAt: r.created_at,
    canConvertToOrder: items.every((item) => Boolean(item.lotId)),
    items,
  };
}

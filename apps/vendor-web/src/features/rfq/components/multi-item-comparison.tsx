'use client';
import type { RequestForQuote } from '@/types/negotiation';
import { Button } from '@/components/ui/button';
import { rfqMoney } from '../amounts';

export function MultiItemComparison({
  rfq,
  canAward,
  onAccept,
  onConvert,
  acceptingId,
}: {
  rfq: RequestForQuote;
  canAward: boolean;
  onAccept: (id: string) => void;
  onConvert: (id: string) => void;
  acceptingId?: string | null;
}) {
  const comparable = rfq.bids.filter(
    (b) =>
      b.isDirectlyComparable &&
      b.status === 'submitted' &&
      b.totalMinor &&
      b.validUntil &&
      Date.parse(b.validUntil) > Date.now(),
  );
  const lowest = comparable.reduce<bigint | null>(
    (value, bid) =>
      value === null || BigInt(bid.totalMinor!) < value
        ? BigInt(bid.totalMinor!)
        : value,
    null,
  );
  return (
    <div
      className="space-y-4"
      aria-label="Complete multi-item quotation comparison"
    >
      {!rfq.bids.length && (
        <p>
          No Supplier Quotes Received Yet. Suppliers must quote every requested
          item.
        </p>
      )}
      {rfq.bids.map((bid) => {
        const complete =
          bid.items?.length === rfq.items?.length &&
          bid.totalMinor !== undefined;
        const expired =
          !bid.validUntil ||
          !Number.isFinite(Date.parse(bid.validUntil)) ||
          Date.parse(bid.validUntil) <= Date.now();
        const awarded = rfq.awardedBidId === bid.id;
        return (
          <section
            key={bid.id}
            className="space-y-3 rounded border p-4"
            aria-label={`Quotation from ${bid.sellerBusinessName}`}
          >
            <h4 className="font-semibold">{bid.sellerBusinessName}</h4>
            <p>
              {bid.originLocation} · {bid.status}
              {expired
                ? ' · Expired/unavailable validity'
                : ` · Valid until ${new Date(bid.validUntil!).toLocaleString('en-IN')}`}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="text-left">
                  Every requested item with its original unit
                </caption>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Offered / requested</th>
                    <th>Unit price</th>
                    <th>Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {rfq.items?.map((item) => {
                    const line = bid.items?.find(
                      (i) => i.rfqItemId === item.id,
                    );
                    return (
                      <tr key={item.id}>
                        <th scope="row">{item.title}</th>
                        <td>
                          {line
                            ? `${line.quantity} / ${item.quantity} ${item.unit}`
                            : 'Missing quotation line'}
                        </td>
                        <td>
                          {line
                            ? `${rfqMoney(line.unitPriceMinor)} / ${line.unit}`
                            : 'Unavailable'}
                        </td>
                        <td>
                          {line ? rfqMoney(line.lineTotalMinor) : 'Unavailable'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="font-semibold">
              Commercial total:{' '}
              {bid.totalMinor ? rfqMoney(bid.totalMinor) : 'Unavailable'}
            </p>
            <p>
              {bid.isDirectlyComparable
                ? 'Full request — directly comparable'
                : 'Partial quantities — compare each item; totals are not like-for-like.'}
            </p>
            {bid.isDirectlyComparable &&
              !expired &&
              bid.status === 'submitted' &&
              lowest !== null &&
              bid.totalMinor &&
              BigInt(bid.totalMinor) === lowest && (
                <p>Lowest comparable commercial total</p>
              )}
            {awarded ? (
              <>
                <p>Awarded quotation</p>
                {canAward &&
                  (rfq.canConvertToOrder ? (
                    <Button onClick={() => onConvert(bid.id)}>
                      Open awarded order
                    </Button>
                  ) : (
                    <p>
                      Generic request: no listing-linked order conversion is
                      available.
                    </p>
                  ))}
              </>
            ) : canAward &&
              rfq.status === 'open' &&
              bid.status === 'submitted' ? (
              <Button
                disabled={Boolean(acceptingId) || expired || !complete}
                onClick={() => {
                  if (
                    !expired &&
                    complete &&
                    bid.validUntil &&
                    Date.parse(bid.validUntil) > Date.now()
                  )
                    onAccept(bid.id);
                }}
              >
                {acceptingId === bid.id ? 'Accepting...' : 'Accept Quote'}
              </Button>
            ) : (
              <p>Awaiting buyer decision</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

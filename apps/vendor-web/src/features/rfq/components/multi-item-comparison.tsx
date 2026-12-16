'use client';
import type { RequestForQuote } from '@/types/negotiation';
import { Button } from '@/components/ui/button';
import { rfqMoney } from '../amounts';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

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
    <div className="space-y-4" aria-label={vt('m7b6307135ecf')}>
      {!rfq.bids.length && <p>{vt('m982b5992665c')}</p>}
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
            aria-label={vt('m43f8c84754eb', { v0: bid.sellerBusinessName })}
          >
            <h4 className="font-semibold">{bid.sellerBusinessName}</h4>
            <p>
              {bid.originLocation} · {bid.status}
              {expired
                ? vt('m90e553556aed')
                : vt('mebaa6a56adc2', {
                    v0: new Date(bid.validUntil!).toLocaleString(
                      workflowLocale,
                    ),
                  })}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="text-left">{vt('m7136ee3b6cd7')}</caption>
                <thead>
                  <tr>
                    <th>{vt('m652bcc3a4784')}</th>
                    <th>{vt('m464f75127d64')}</th>
                    <th>{vt('me5018fc94505')}</th>
                    <th>{vt('mab8055a39c03')}</th>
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
                            : vt('mf78f033e24e2')}
                        </td>
                        <td>
                          {line
                            ? `${rfqMoney(line.unitPriceMinor)} / ${line.unit}`
                            : vt('mca1844969742')}
                        </td>
                        <td>
                          {line
                            ? rfqMoney(line.lineTotalMinor)
                            : vt('mca1844969742')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="font-semibold">
              {vt('m65a63e1eccba')}{' '}
              {bid.totalMinor ? rfqMoney(bid.totalMinor) : vt('mca1844969742')}
            </p>
            <p>
              {bid.isDirectlyComparable
                ? vt('m22274333f90e')
                : vt('m34cd09a51fd2')}
            </p>
            {bid.isDirectlyComparable &&
              !expired &&
              bid.status === 'submitted' &&
              lowest !== null &&
              bid.totalMinor &&
              BigInt(bid.totalMinor) === lowest && <p>{vt('m7cb73a8bdec3')}</p>}
            {awarded ? (
              <>
                <p>{vt('md27832f324be')}</p>
                {canAward &&
                  (rfq.canConvertToOrder ? (
                    <Button onClick={() => onConvert(bid.id)}>
                      {vt('m69cca77ad2ae')}
                    </Button>
                  ) : (
                    <p>{vt('m45e52d363e89')}</p>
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
                {acceptingId === bid.id
                  ? vt('m31409c77894f')
                  : vt('mcd3b346cfa07')}
              </Button>
            ) : (
              <p>{vt('mb409d300da22')}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

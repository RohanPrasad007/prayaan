'use client';
import { useCallback, useEffect, useId, useState } from 'react';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import { Button } from '@/components/ui/button';
import { receiptTrip, receiptOperationIdentity } from '../receipt-trip';
import { ConsignmentFulfilment } from './consignment-fulfilment';
import { addressLabel } from '@vt/ui/components/address-change-review';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

interface Props {
  order: AggregateOrder;
  userId: string;
  businessId: string;
  readValid: boolean;
  refreshing?: boolean;
  onSaved: () => Promise<void>;
}
interface Selection {
  id: string;
  identity: string;
}
function pending(c: SupplierConsignment) {
  return (
    String(
      c.sellerDispatch?.status ?? c.backendStatus ?? c.status,
    ).toUpperCase() === 'DELIVERY_PENDING_CONFIRMATION'
  );
}
export function BuyerDeliveryReceipts(props: Props) {
  if (!props.userId || props.order.buyerId !== props.businessId) return null;
  return (
    <ScopedReceipts
      key={`${props.userId}:${props.businessId}:${props.order.orderId}`}
      {...props}
    />
  );
}
function ScopedReceipts({
  order,
  userId,
  businessId,
  readValid,
  refreshing = false,
  onSaved,
}: Props) {
  const vt = useWorkflowMessages();

  const pendingDeliveries = order.consignments.filter(pending);
  const [choice, setChoice] = useState<{
    selection: Selection | null;
    explicit: boolean;
    notice: string;
  }>(() => ({
    selection:
      pendingDeliveries.length === 1
        ? {
            id: pendingDeliveries[0].consignmentId,
            identity: receiptOperationIdentity(order, pendingDeliveries[0]),
          }
        : null,
    explicit: false,
    notice: '',
  }));
  const [locked, setLocked] = useState(false);
  const handleLocked = useCallback((value: boolean) => setLocked(value), []);
  const cargo = choice.selection
    ? pendingDeliveries.find((c) => c.consignmentId === choice.selection!.id)
    : undefined;
  const validSelection = Boolean(
    cargo &&
    choice.selection?.identity === receiptOperationIdentity(order, cargo),
  );
  useEffect(() => {
    if (choice.selection && !validSelection)
      setChoice((current) =>
        current.selection === choice.selection
          ? {
              selection: null,
              explicit: true,
              notice:
                'The selected delivery changed or is no longer pending. Its receipt form has been closed. Review current status and choose a delivery again; any earlier request must be reconciled from server state.',
            }
          : current,
      );
    else if (
      !choice.selection &&
      !choice.explicit &&
      pendingDeliveries.length === 1
    ) {
      const only = pendingDeliveries[0];
      setChoice((current) =>
        current.selection || current.explicit
          ? current
          : {
              ...current,
              selection: {
                id: only.consignmentId,
                identity: receiptOperationIdentity(order, only),
              },
            },
      );
    }
  }, [
    choice.selection,
    choice.explicit,
    validSelection,
    pendingDeliveries,
    order,
  ]);
  const group = useId();
  const verifiedDeliveries = order.consignments.filter(
    (c) =>
      c.deliveryReceiptVerifiedAt &&
      ['DELIVERED', 'COMPLETED'].includes(
        String(c.backendStatus ?? c.status).toUpperCase(),
      ),
  );
  if (!pendingDeliveries.length && verifiedDeliveries.length)
    return (
      <section
        aria-label={vt('mfdb889d60bac')}
        className="space-y-3 rounded-xl border border-[#BDD8C6] bg-[#EAF4EE] p-5"
      >
        <h2 className="text-lg font-semibold">{vt('ma326ecd86057')}</h2>
        <p className="text-sm">{vt('m5335ebd26e53')} </p>
        <ul className="space-y-2">
          {verifiedDeliveries.map((c) => (
            <li
              key={c.consignmentId}
              className="rounded-lg border border-[#D7E4DC] bg-white p-3 text-sm"
            >
              <strong>{c.supplierName || vt('m01498fa31d5a')}</strong> ·{' '}
              {c.destinationLocation || vt('m730f66958d23')}
              <span className="mt-1 block text-[#165B33]">
                {vt('mff99dc027f58')}{' '}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-sm">
          {verifiedDeliveries.length} {vt('m28391d3bc64e')}{' '}
          {order.consignments.length} {vt('m36d533a3c787')}{' '}
        </p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={refreshing}
          onClick={() => void onSaved().catch(() => undefined)}
        >
          {vt('mb35780bc50a4')}{' '}
        </Button>
      </section>
    );
  if (!pendingDeliveries.length && !choice.selection && !choice.notice)
    return null;
  return (
    <section
      aria-label={vt('m4b2869bf2a47')}
      className="space-y-4 rounded-xl border border-[#D7E4DC] bg-white p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold">{vt('mbd82157adf68')}</h2>
      <p className="text-sm text-[#475D50]">{vt('m415d195de694')} </p>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={refreshing}
        onClick={() => void onSaved().catch(() => undefined)}
      >
        {vt('mb35780bc50a4')}
      </Button>
      {(choice.notice || (!validSelection && choice.selection)) && (
        <p role="status">{choice.notice || vt('mb08a884b3928')}</p>
      )}
      {(pendingDeliveries.length > 1 || !validSelection) && (
        <fieldset disabled={locked || !readValid} className="space-y-2">
          <legend className="font-medium">{vt('m627da48fb7ed')}</legend>
          {pendingDeliveries.map((c) => {
            const resolution = receiptTrip(order, c);
            const summary = c.sellerDispatch
              ? 'Seller-managed delivery'
              : resolution.state === 'RESOLVED'
                ? `Trip ${c.tripRef || resolution.tripId}`
                : `Assignment ${resolution.state.toLowerCase()} — refresh before receipt`;
            return (
              <label
                key={c.consignmentId}
                className="flex cursor-pointer items-start gap-3 rounded border p-3 text-sm break-words"
              >
                <input
                  className="mt-1 shrink-0"
                  type="radio"
                  name={group}
                  checked={
                    validSelection && choice.selection?.id === c.consignmentId
                  }
                  onChange={() =>
                    setChoice({
                      selection: {
                        id: c.consignmentId,
                        identity: receiptOperationIdentity(order, c),
                      },
                      explicit: true,
                      notice: '',
                    })
                  }
                  aria-label={vt('m0b40d7a33165', { v0: c.consignmentId })}
                />
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {c.supplierName} ·{' '}
                    {c.consignmentReference ||
                      vt('m3ff6179d021a', { v0: c.consignmentId.slice(-8) })}
                  </span>
                  <span className="block">
                    {vt('m0c109e62332e')}{' '}
                    {addressLabel(
                      c.destinationDetails ?? { city: c.destinationLocation },
                    )}
                  </span>
                  <span className="block text-xs text-[#475D50]">
                    {resolution.state === 'RESOLVED'
                      ? vt('m078d90ef0424')
                      : summary}
                  </span>
                  <span className="block">
                    {c.sellerDispatch
                      ? vt('m7d43bf3facd7')
                      : c.deliveryReceiptVerifiedAt
                        ? vt('m44579a8e04fb')
                        : c.deliveryReceiptReady
                          ? vt('mabfbb0e213f3')
                          : vt('md3078dfd8134')}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {!pendingDeliveries.length && <p role="status">{vt('m5335ebd26e53')} </p>}
      {!validSelection && pendingDeliveries.length > 1 && !choice.notice && (
        <p role="status">{vt('mfcda621fd147')}</p>
      )}
      {validSelection && cargo && (
        <div aria-label={vt('m7fa67b8b62f8')} className="space-y-2">
          <ConsignmentFulfilment
            key={choice.selection!.identity}
            order={order}
            cargo={cargo}
            userId={userId}
            businessId={businessId}
            workspace="BUYER"
            canBuy
            canSell={false}
            readValid={readValid}
            onSaved={onSaved}
            onReceiptBlockedChange={handleLocked}
          />
        </div>
      )}
    </section>
  );
}

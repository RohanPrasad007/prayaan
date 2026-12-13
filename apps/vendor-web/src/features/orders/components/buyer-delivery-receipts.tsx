'use client';
import { useCallback, useEffect, useId, useState } from 'react';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import { Button } from '@/components/ui/button';
import { receiptTrip, receiptOperationIdentity } from '../receipt-trip';
import { ConsignmentFulfilment } from './consignment-fulfilment';
import { addressLabel } from '@vt/ui/components/address-change-review';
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
  if (!pendingDeliveries.length && !choice.selection && !choice.notice)
    return null;
  return (
    <section
      aria-label="Pending delivery receipt"
      className="space-y-3 rounded border p-4"
    >
      <h2 className="font-semibold">Choose the delivery you received</h2>
      <p className="text-sm">
        Each carrier delivery has its own receipt PIN. Successful Driver
        verification confirms goods received; generating or displaying a PIN
        does not. Seller-managed receipt confirmation remains separate.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={refreshing}
        onClick={() => void onSaved().catch(() => undefined)}
      >
        Refresh receipt status
      </Button>
      {(choice.notice || (!validSelection && choice.selection)) && (
        <p role="status">
          {choice.notice ||
            'The selected delivery changed. Review current status and choose it again.'}
        </p>
      )}
      {locked && (
        <p role="status">
          Finish or reconcile the current receipt request before changing
          delivery.
        </p>
      )}
      {!readValid && (
        <p role="status">
          Current order state is being checked or could not be confirmed.
          Receipt actions are blocked until a successful refresh.
        </p>
      )}
      <fieldset disabled={locked || !readValid} className="space-y-2">
        <legend className="font-medium">Pending deliveries</legend>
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
                aria-label={`Select delivery ${c.consignmentId}`}
              />
              <span className="min-w-0">
                <span className="block font-semibold">
                  {c.supplierName} · Delivery {c.consignmentId}
                </span>
                <span className="block">
                  Destination:{' '}
                  {addressLabel(
                    c.destinationDetails ?? { city: c.destinationLocation },
                  )}
                </span>
                <span className="block">{summary}</span>
                <span className="block">
                  {c.sellerDispatch
                    ? 'Review seller-submitted proof'
                    : c.deliveryReceiptVerifiedAt
                      ? 'Earlier PIN verified; receipt finalization needs reviewed reconciliation'
                      : c.deliveryReceiptReady
                        ? 'Driver evidence ready; on-site receipt verification pending'
                        : 'Waiting for Driver quantities, photos or measurement review'}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {!pendingDeliveries.length && (
        <p role="status">
          No pending deliveries remain in the current server state.
        </p>
      )}
      {!validSelection && pendingDeliveries.length > 1 && !choice.notice && (
        <p role="status">
          Select the exact delivery below before requesting a receipt code or
          email confirmation.
        </p>
      )}
      {validSelection && cargo && (
        <div aria-label="Selected delivery" className="space-y-2">
          <p className="text-sm font-semibold">
            Selected delivery: {cargo.consignmentId} · {cargo.supplierName} ·{' '}
            {cargo.destinationLocation}
          </p>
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

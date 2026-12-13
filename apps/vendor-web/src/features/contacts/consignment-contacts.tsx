'use client';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import { BookingContactEditor, useContactScope } from './contacts';
export function ConsignmentContacts({
  order,
  cargo,
  readValid,
  onSaved,
}: {
  order: AggregateOrder;
  cargo: SupplierConsignment;
  readValid: boolean;
  onSaved: () => Promise<void>;
}) {
  const { viewer, businessId, owner } = useContactScope();
  if (
    !viewer ||
    !businessId ||
    (businessId !== order.buyerId && businessId !== cargo.supplierId)
  )
    return null;
  const active = !['delivered', 'cancelled'].includes(cargo.status);
  return (
    <section
      aria-label="Shipment operational contacts"
      className="flex flex-col gap-3"
    >
      <p>
        Pickup business: {cargo.supplierName} · Delivery business:{' '}
        {order.buyerBusinessName}. These private contacts belong to this
        consignment, including seller self-dispatch; Driver calling follows the
        assigned trip’s own stop/consignment.
      </p>
      <BookingContactEditor
        key={`${viewer}:${businessId}:${cargo.consignmentId}:PICKUP`}
        kind="PICKUP"
        consignmentId={cargo.consignmentId}
        value={cargo.pickupContact}
        version={cargo.version}
        owner={active && owner && businessId === cargo.supplierId}
        readValid={readValid}
        onSaved={onSaved}
      />
      <BookingContactEditor
        key={`${viewer}:${businessId}:${cargo.consignmentId}:DELIVERY`}
        kind="DELIVERY"
        consignmentId={cargo.consignmentId}
        value={cargo.deliveryContact}
        version={cargo.version}
        owner={active && owner && businessId === order.buyerId}
        readValid={readValid}
        onSaved={onSaved}
      />
      {!active && (
        <p>Delivered/cancelled shipment contact history is locked.</p>
      )}
    </section>
  );
}

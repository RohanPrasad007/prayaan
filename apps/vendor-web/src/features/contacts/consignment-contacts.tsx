'use client';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import { BookingContactEditor, useContactScope } from './contacts';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

  const { viewer, businessId, owner } = useContactScope();
  if (
    !viewer ||
    !businessId ||
    (businessId !== order.buyerId && businessId !== cargo.supplierId)
  )
    return null;
  const active = !['delivered', 'cancelled'].includes(cargo.status);
  return (
    <section aria-label={vt('m0545d0093fda')} className="flex flex-col gap-3">
      <p>
        {vt('m2324bbfcfdb2')} {cargo.supplierName} {vt('mcddf55390af6')}{' '}
        {order.buyerBusinessName}
        {vt('m3501c7481bdf')}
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
      {!active && <p>{vt('m698864d69c85')}</p>}
    </section>
  );
}

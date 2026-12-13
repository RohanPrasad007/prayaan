import type { SupplierConsignment } from '@/types/order';
import { assignmentLabel } from '../assignment';

export function ConsignmentAssignment({
  cargo,
  refreshing,
  onRefresh,
}: {
  cargo: SupplierConsignment;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const recorded = Boolean(cargo.assignmentView?.assignment);
  const missing =
    recorded && (!cargo.assignedTruck || !cargo.assignedDriverName);
  return (
    <section
      aria-label="Transport assignment"
      className="space-y-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5 text-[11px]"
    >
      <p role="status">
        {refreshing
          ? 'Refreshing assignment…'
          : assignmentLabel(cargo.assignmentView)}
      </p>
      {missing && <p>Assignment recorded; details unavailable</p>}
      {(recorded || cargo.sellerDispatch) && (
        <>
          <p>
            Carrier unit:{' '}
            <strong>{cargo.assignedTruck || 'Details unavailable'}</strong>
          </p>
          <p>
            Driver:{' '}
            <strong>{cargo.assignedDriverName || 'Details unavailable'}</strong>
            {cargo.assignedDriverPhone && cargo.sellerDispatch && (
              <span> ({cargo.assignedDriverPhone})</span>
            )}
          </p>
        </>
      )}
      <p>Assignment is not confirmation of pickup or loading.</p>
      <button
        type="button"
        className="underline disabled:opacity-50"
        disabled={refreshing}
        onClick={onRefresh}
      >
        Refresh assignment
      </button>
    </section>
  );
}

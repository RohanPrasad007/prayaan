'use client';
import type { SupplierConsignment } from '@/types/order';
import { assignmentLabel } from '../assignment';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function ConsignmentAssignment({
  cargo,
  refreshing,
  onRefresh,
}: {
  cargo: SupplierConsignment;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const recorded = Boolean(cargo.assignmentView?.assignment);
  const missing =
    recorded && (!cargo.assignedTruck || !cargo.assignedDriverName);
  return (
    <section
      aria-label={vt('m651bbd0cb924')}
      className="space-y-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5 text-[11px]"
    >
      <p role="status">
        {refreshing
          ? vt('m3bb1afb75293')
          : workflowText(assignmentLabel(cargo.assignmentView))}
      </p>
      {missing && <p>{vt('m99d1f22ea8a3')}</p>}
      {(recorded || cargo.sellerDispatch) && (
        <>
          <p>
            {vt('m145beecebd66')}{' '}
            <strong>{cargo.assignedTruck || vt('m72d19b161671')}</strong>
          </p>
          <p>
            {vt('m8bc4a5ebed89')}{' '}
            <strong>{cargo.assignedDriverName || vt('m72d19b161671')}</strong>
            {cargo.assignedDriverPhone && cargo.sellerDispatch && (
              <span> ({cargo.assignedDriverPhone})</span>
            )}
          </p>
        </>
      )}
      <p>{vt('me820a13a48fe')}</p>
      <button
        type="button"
        className="underline disabled:opacity-50"
        disabled={refreshing}
        onClick={onRefresh}
      >
        {vt('mba1568f17357')}
      </button>
    </section>
  );
}

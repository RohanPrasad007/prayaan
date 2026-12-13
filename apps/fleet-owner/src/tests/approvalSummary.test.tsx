import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { VehicleApprovalSummary } from '@/components/common/VehicleApprovalSummary';
import { mapDocumentFromDb } from '@/api/mappers/document.mapper';
const kinds = [
  'REGISTRATION_CERTIFICATE',
  'FITNESS_CERTIFICATE',
  'INSURANCE_POLICY',
  'POLLUTION_UNDER_CONTROL',
];
function docs(ready = false) {
  return kinds.map((kind, index) =>
    mapDocumentFromDb({
      id: String(index),
      vehicle_id: 'vehicle',
      kind,
      status: 'PENDING_REVIEW',
      created_at: '2026-12-11T12:00:00Z',
      reviewState: {
        submissionStatus: 'PENDING_REVIEW',
        isLatestSubmission: true,
        manualReview: {
          decision: 'MANUALLY_REVIEWED',
          reason: 'Inspected current evidence',
          reviewedAt: '2026-12-11T12:00:00Z',
          expiresOn: '2030-12-31',
          expired: false,
        },
        entityApproval: {
          status: ready ? 'VERIFIED' : 'PENDING',
          documentsCurrent: true,
          ready,
          blockers: ready ? [] : ['Independent Admin entity approval required'],
        },
        officialVerification: false,
      },
    }),
  );
}
afterEach(cleanup);
it('complete document reviews do not automatically become final vehicle approval', () => {
  const view = render(
    <VehicleApprovalSummary
      status="PENDING"
      documents={docs()}
      feedback={null}
    />,
  );
  expect(
    screen.getByText('Documents complete · Awaiting Admin approval'),
  ).toBeVisible();
  expect(screen.queryByText('Vehicle approved')).toBeNull();
  view.rerender(
    <VehicleApprovalSummary
      status="VERIFIED"
      documents={docs(true)}
      feedback={{
        status: 'VERIFIED',
        decision: 'APPROVE',
        reason: 'Approved current evidence',
        decidedAt: null,
        officialVerification: false,
      }}
    />,
  );
  expect(screen.getByText('Vehicle approved')).toBeVisible();
});
it('replacement/historical and expired reviews cannot produce a positive current summary', () => {
  const values = docs();
  values[0].reviewState!.isLatestSubmission = false;
  const view = render(
    <VehicleApprovalSummary
      status="PENDING"
      documents={values}
      feedback={null}
    />,
  );
  expect(
    screen.queryByText('Documents complete · Awaiting Admin approval'),
  ).toBeNull();
  const expired = docs();
  expired[0].reviewState!.manualReview!.expired = true;
  view.rerender(
    <VehicleApprovalSummary
      status="PENDING"
      documents={expired}
      feedback={null}
    />,
  );
  expect(
    screen.queryByText('Documents complete · Awaiting Admin approval'),
  ).toBeNull();
});
it('a final rejection displays its actual reason and next action', () => {
  render(
    <VehicleApprovalSummary
      status="REJECTED"
      documents={[]}
      feedback={{
        status: 'REJECTED',
        decision: 'REJECT',
        reason: 'Replace the unreadable certificate',
        decidedAt: null,
        officialVerification: false,
      }}
    />,
  );
  expect(screen.getByText('Vehicle rejected · action required')).toBeVisible();
  expect(screen.getByText('Replace the unreadable certificate')).toBeVisible();
});

import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({ get: vi.fn(), epoch: 0 }));
vi.mock('@/api/client/httpClient', () => ({
  httpClient: { get: fixture.get },
}));
vi.mock('@/api/client/sessionBoundary', () => ({
  fleetSessionGeneration: () => fixture.epoch,
  assertFleetSession: (generation: number) => {
    if (generation !== fixture.epoch) throw Error('Scope changed');
  },
}));
import { DriverApprovalSummary } from '@/components/common/DriverApprovalSummary';
const state = (ready: boolean) => ({
  submissionStatus: 'READY',
  isLatestSubmission: true,
  manualReview: {
    decision: 'MANUALLY_REVIEWED',
    reason: 'Current readable evidence inspected',
    reviewedAt: '2026-12-11T10:00:00Z',
    expiresOn: '2030-12-31',
    expired: false,
  },
  entityApproval: {
    status: ready ? 'APPROVED' : 'SUBMITTED',
    documentsCurrent: true,
    ready,
    blockers: ready ? [] : ['Independent Admin entity approval required'],
  },
  officialVerification: false,
});
function data(id: string, ready: boolean) {
  return {
    driverId: id,
    kycStatus: ready ? 'APPROVED' : 'SUBMITTED',
    documents: ['AADHAAR_FRONT', 'DRIVING_LICENSE'].map(
      (documentType, index) => ({
        assetId: String(index),
        documentType,
        status: 'READY',
        reviewState: state(ready),
      }),
    ),
  };
}
beforeEach(() => {
  fixture.epoch = 0;
  fixture.get.mockReset();
});
afterEach(cleanup);
it('shows the final approval transition without requesting signed links or making owner approval possible', async () => {
  let approved = false;
  fixture.get.mockImplementation(async (url: string) =>
    url.includes('kyc-documents')
      ? data('driver', approved)
      : {
          status: approved ? 'APPROVED' : 'SUBMITTED',
          decision: approved ? 'APPROVE' : null,
          reason: approved ? 'Approved current required evidence' : null,
          decidedAt: null,
          officialVerification: false,
        },
  );
  render(<DriverApprovalSummary id="driver" />);
  await screen.findByText('Documents complete · Awaiting Admin approval');
  expect(fixture.get).toHaveBeenCalledWith(
    '/api/v1/drivers/driver/kyc-documents',
    { params: { metadataOnly: true } },
  );
  expect(screen.queryByRole('button', { name: /Approve Driver/ })).toBeNull();
  approved = true;
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh Driver review status' }),
  );
  await screen.findByText('Driver approved');
});
it('discarded older-scope replies cannot restore private review state after changing Driver', async () => {
  let finish: (value: unknown) => void = () => {};
  fixture.get.mockImplementation(async (url: string) => {
    if (url.includes('/driver-a/kyc-documents'))
      return new Promise((resolve) => {
        finish = resolve;
      });
    if (url.includes('kyc-documents')) return data('driver-b', false);
    return {
      status: 'SUBMITTED',
      decision: null,
      reason: null,
      decidedAt: null,
      officialVerification: false,
    };
  });
  const view = render(<DriverApprovalSummary id="driver-a" />);
  await waitFor(() => expect(fixture.get).toHaveBeenCalled());
  fixture.epoch++;
  view.rerender(<DriverApprovalSummary id="driver-b" />);
  await screen.findByText('Documents complete · Awaiting Admin approval');
  finish({ ...data('driver-a', true), kycStatus: 'REJECTED' });
  await waitFor(() =>
    expect(screen.queryByText('Driver rejected · action required')).toBeNull(),
  );
  expect(
    screen.getByText('Documents complete · Awaiting Admin approval'),
  ).toBeVisible();
});

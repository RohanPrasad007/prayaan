vi.mock('@/api/client/httpClient', () => ({
  httpClient: {
    get: vi.fn().mockResolvedValue({
      status: 'PENDING',
      decision: null,
      reason: null,
      decidedAt: null,
      officialVerification: false,
    }),
  },
}));
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { VehicleDetailPage } from '@/app/(portal)/vehicles/[id]/view';
import { VehicleUploadPage } from '@/app/(portal)/vehicles/[id]/upload/view';
import { mapDocumentFromDb } from '@/api/mappers/document.mapper';
import { useDocumentReviewRefresh } from '@/hooks/useDocumentReviewRefresh';
import { retireFleetRequests } from '@/api/client/sessionBoundary';
const mocks = vi.hoisted(() => ({ vehicle: vi.fn(), documents: vi.fn() }));
vi.mock('@/services', () => ({
  vehicleService: { getVehicleById: mocks.vehicle },
  documentService: { getDocumentsForEntity: mocks.documents },
}));
const vehicle = {
  id: 'vehicle',
  registrationNumber: 'MH01AB1234',
  status: 'AVAILABLE',
  verificationStatus: 'PENDING_REVIEW',
};
const state = (
  decision = 'MANUALLY_REVIEWED',
  latest = true,
  expired = false,
) => ({
  submissionStatus: 'PENDING_REVIEW',
  isLatestSubmission: latest,
  manualReview: {
    decision,
    reason: 'Owner-visible reason',
    reviewedAt: '2026-12-11T12:00:00Z',
    expiresOn: decision === 'MANUALLY_REVIEWED' ? '2030-12-31' : null,
    expired,
  },
  entityApproval: {
    status: 'PENDING',
    documentsCurrent: false,
    ready: false,
    blockers: ['Independent Admin entity approval required'],
  },
  officialVerification: false,
});
const doc = (id: string, review = state(), date = '2026-12-11T12:00:00Z') =>
  mapDocumentFromDb({
    id,
    entityId: 'vehicle',
    kind: 'REGISTRATION_CERTIFICATE',
    fileName: id + '.pdf',
    status: 'PENDING_REVIEW',
    createdAt: date,
    uploadedAt: date,
    reviewState: review,
  });
function page(upload = false) {
  return render(
    <MemoryRouter
      initialEntries={[
        upload ? '/vehicles/vehicle/upload' : '/vehicles/vehicle',
      ]}
    >
      <Routes>
        <Route
          path={upload ? '/vehicles/:id/upload' : '/vehicles/:id'}
          element={upload ? <VehicleUploadPage /> : <VehicleDetailPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  mocks.vehicle.mockResolvedValue(vehicle);
  mocks.documents.mockResolvedValue([doc('current')]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('shows passing manual inspection separately from pending entity approval and exposes rejection reasons after refresh', async () => {
  page();
  await screen.findByTestId('vehicle-detail-page');
  expect(screen.getByText('1 / 4 CURRENT MANUAL REVIEWS')).toBeVisible();
  expect(
    screen.getByText('Pending Admin Verification', { exact: true }),
  ).toBeVisible();
  mocks.documents.mockResolvedValue([doc('current', state('REJECTED'))]);
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh review status' }),
  );
  await screen.findAllByRole('link', { name: 'Upload replacement' });
  expect(screen.getByText('0 / 4 CURRENT MANUAL REVIEWS')).toBeVisible();
  const reviewDetails = screen.getAllByText('Review details')[0];
  expect(reviewDetails.closest('details')).not.toHaveAttribute('open');
  fireEvent.click(reviewDetails);
  expect(screen.getAllByText('Owner-visible reason')[0]).toBeVisible();
});
it('a pending replacement wins over a historical passing document', async () => {
  const replacement = doc(
    'replacement',
    { ...state(), manualReview: null } as never,
    '2026-12-12T12:00:00Z',
  );
  mocks.documents.mockResolvedValue([
    doc('old', state('MANUALLY_REVIEWED', false)),
    replacement,
  ]);
  page();
  await screen.findByTestId('vehicle-detail-page');
  expect(screen.getByText('0 / 4 CURRENT MANUAL REVIEWS')).toBeVisible();
  const rcRow = within(screen.getByTestId('vehicle-compliance-table'))
    .getByText('Registration Certificate (RC)')
    .closest('tr')!;
  expect(within(rcRow).getByText('replacement.pdf')).toBeVisible();
  expect(within(rcRow).queryByText('MANUALLY REVIEWED')).toBeNull();
});
it('keeps forgery distinct and expiry cannot count as a current passing review', async () => {
  mocks.documents.mockResolvedValue([
    doc('forgery', state('SUSPECTED_FORGERY')),
  ]);
  page();
  await screen.findByTestId('vehicle-detail-page');
  expect(
    screen.getAllByText(/Suspected forgery.*independent Admin resolution/)
      .length,
  ).toBeGreaterThan(0);
  mocks.documents.mockResolvedValue([
    doc('expired', state('MANUALLY_REVIEWED', true, true)),
  ]);
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh review status' }),
  );
  await screen.findAllByText('Manual review expired');
  expect(screen.getByText('0 / 4 CURRENT MANUAL REVIEWS')).toBeVisible();
});
it('focus refresh preserves an upload draft and shows the new rejection state', async () => {
  page(true);
  await screen.findByText('current.pdf');
  const input = screen.getByLabelText('Document Number');
  fireEvent.change(input, { target: { value: 'DRAFT-123' } });
  mocks.documents.mockResolvedValue([doc('current', state('REJECTED'))]);
  fireEvent.focus(window);
  await screen.findAllByText('Rejected · upload replacement');
  expect(input).toHaveValue('DRAFT-123');
});
it('retires an in-flight page read after an actor boundary', async () => {
  let release!: (value: unknown) => void;
  mocks.documents.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  page();
  await waitFor(() => expect(mocks.documents).toHaveBeenCalled());
  retireFleetRequests();
  await act(async () => release([doc('private-old-actor')]));
  expect(screen.queryByText('private-old-actor.pdf')).toBeNull();
});
it('coalesces focus events, limits automatic polling and preserves mounted drafts', async () => {
  vi.useFakeTimers();
  let finish!: () => void;
  const load = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  function Harness() {
    const result = useDocumentReviewRefresh(load, true);
    return (
      <>
        <input aria-label="draft" defaultValue="unsaved" />
        <button onClick={() => void result.refresh(true)}>Retry review</button>
        <p>{result.error}</p>
      </>
    );
  }
  render(<Harness />);
  fireEvent.focus(window);
  fireEvent.focus(window);
  fireEvent(document, new Event('visibilitychange'));
  expect(load).toHaveBeenCalledTimes(1);
  await act(async () => finish());
  load.mockResolvedValue();
  for (let i = 0; i < 12; i++)
    await act(async () => vi.advanceTimersByTimeAsync(30000));
  expect(load).toHaveBeenCalledTimes(6);
  expect(screen.getByLabelText('draft')).toHaveValue('unsaved');
  fireEvent.click(screen.getByRole('button', { name: 'Retry review' }));
  await act(async () => {});
  expect(load).toHaveBeenCalledTimes(7);
});

it('explicit pending state cannot promote an old simulated status and malformed decisions fail closed', () => {
  const reviewState = { ...state(), manualReview: null };
  expect(
    mapDocumentFromDb({ id: 'legacy', status: 'DEMO_VERIFIED', reviewState })
      .verificationStatus,
  ).toBe('PENDING_REVIEW');
  expect(
    mapDocumentFromDb({
      id: 'upload',
      status: 'UPLOAD_PENDING',
      reviewState: { ...reviewState, submissionStatus: 'UPLOAD_PENDING' },
    }).verificationStatus,
  ).toBe('UPLOAD_PENDING');
  expect(() =>
    mapDocumentFromDb({
      id: 'invalid',
      reviewState: {
        ...state(),
        manualReview: {
          ...state().manualReview,
          decision: 'OFFICIALLY_VERIFIED',
        },
      },
    }),
  ).toThrow();
});

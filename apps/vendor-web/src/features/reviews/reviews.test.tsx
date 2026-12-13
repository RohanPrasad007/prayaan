import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { VendorReview, VendorReviewEligibility } from '@vt/api-contract';
import { ConsignmentReview } from './consignment-review';
import { BusinessReviews } from './business-reviews';
const mocks = vi.hoisted(() => ({
  viewer: 'user-a',
  authStatus: 'authenticated',
  eligibility: vi.fn(),
  profile: vi.fn(),
  create: vi.fn(),
  edit: vi.fn(),
  history: vi.fn(),
}));
vi.mock('./service', () => ({ reviewsService: mocks }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: mocks.viewer }, status: mocks.authStatus }),
}));
const review: VendorReview = {
  id: 'review-a',
  consignmentId: 'cargo-a',
  reviewerBusinessId: 'buyer-a',
  subjectBusinessId: 'seller-a',
  overall: 4,
  communication: 3,
  timeliness: 5,
  comment: 'Controlled completed shipment',
  status: 'PUBLISHED',
  version: 1,
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};
function eligible(
  current: VendorReview | null = null,
  businessId = 'buyer-a',
): VendorReviewEligibility {
  return {
    consignmentId: 'cargo-a',
    reviewerBusinessId: businessId,
    targets: [
      {
        businessId: 'seller-a',
        businessName: 'Seller A',
        alreadyReviewed: Boolean(current),
        existingReview: current,
        canEdit: current?.status === 'PUBLISHED',
      },
    ],
  };
}
beforeEach(() => {
  mocks.viewer = 'user-a';
  mocks.authStatus = 'authenticated';
  mocks.eligibility.mockResolvedValue(eligible());
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
function showReview(delivered = true) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const ui = (businessId = 'buyer-a') => (
    <QueryClientProvider client={client}>
      <ConsignmentReview
        consignmentId="cargo-a"
        businessId={businessId}
        delivered={delivered}
      />
    </QueryClientProvider>
  );
  return { ...render(ui()), client, ui };
}
async function selectTarget() {
  fireEvent.change(await screen.findByLabelText('Business to review'), {
    target: { value: 'seller-a' },
  });
}
function fill() {
  for (const [name, value] of [
    ['Overall score', '4'],
    ['Communication score', '3'],
    ['Timeliness score', '5'],
  ])
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  fireEvent.change(screen.getByLabelText('Comment (optional)'), {
    target: { value: 'Controlled completed shipment' },
  });
}
it('does not offer an invented rating or query eligibility for an incomplete/cancelled consignment', () => {
  showReview(false);
  expect(
    screen.getByText(/Cancelled and incomplete transactions are ineligible/),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Publish review' }),
  ).not.toBeInTheDocument();
  expect(mocks.eligibility).not.toHaveBeenCalled();
});
it('does not request or show private rating controls from an expired session that still has stale identity metadata', () => {
  mocks.authStatus = 'expired';
  showReview();
  expect(
    screen.getByText(
      'Sign in and select your business to review this transaction.',
    ),
  ).toBeInTheDocument();
  expect(mocks.eligibility).not.toHaveBeenCalled();
});
it('requires explicit scores, publishes only an authorized counterparty and refreshes the authoritative review without duplicate submit', async () => {
  let current: VendorReview | null = null;
  mocks.eligibility.mockImplementation(async () => eligible(current));
  mocks.create.mockImplementation(async () => {
    current = review;
    return review;
  });
  showReview();
  await selectTarget();
  expect(screen.getByLabelText('Overall score')).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Publish review' }));
  await screen.findAllByText('Choose an integer score from 1 to 5.');
  expect(mocks.create).not.toHaveBeenCalled();
  fill();
  fireEvent.click(screen.getByRole('button', { name: 'Publish review' }));
  expect(
    await screen.findByText('Your verified review is published.'),
  ).toBeInTheDocument();
  await screen.findByRole('button', { name: 'Save audited edit' });
  expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
    consignmentId: 'cargo-a',
    reviewerBusinessId: 'buyer-a',
    subjectBusinessId: 'seller-a',
    overall: 4,
    communication: 3,
    timeliness: 5,
    comment: 'Controlled completed shipment',
  });
  expect(
    screen.queryByRole('button', { name: 'Publish review' }),
  ).not.toBeInTheDocument();
});
it('refuses a background-changed edit until an explicit authoritative reload, then pins the reloaded version', async () => {
  let current = review;
  mocks.eligibility.mockImplementation(async () => eligible(current));
  mocks.edit.mockImplementation(async () => {
    current = { ...review, version: 3, overall: 2 };
    return current;
  });
  const { client } = showReview();
  await selectTarget();
  current = { ...review, version: 2, overall: 3 };
  await act(async () => {
    client.setQueryData(
      ['review-eligibility', 'user-a', 'buyer-a', 'cargo-a'],
      eligible(current),
    );
  });
  expect(
    await screen.findByText(/Review changed while you were editing/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save audited edit' }),
  ).toBeDisabled();
  expect(mocks.edit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Reload review form' }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Save audited edit' }),
    ).toBeEnabled(),
  );
  expect(screen.getByLabelText('Overall score')).toHaveValue('3');
  fireEvent.change(screen.getByLabelText('Overall score'), {
    target: { value: '2' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save audited edit' }));
  await waitFor(() =>
    expect(mocks.edit).toHaveBeenCalledWith(
      'review-a',
      expect.objectContaining({ expectedVersion: 2, overall: 2 }),
    ),
  );
});
it('shows actual hidden moderation status and private revision evidence without exposing an admin moderation control', async () => {
  mocks.eligibility.mockResolvedValue(
    eligible({ ...review, status: 'HIDDEN', version: 2 }),
  );
  mocks.history.mockResolvedValue([
    { version: 1, status: 'PUBLISHED', overall: 4 },
    {
      version: 2,
      status: 'HIDDEN',
      overall: 4,
      change_reason: 'Controlled moderation reason',
    },
  ]);
  showReview();
  await selectTarget();
  expect(screen.getByText(/Hidden by moderation/)).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save audited edit' }),
  ).toBeDisabled();
  fireEvent.click(
    screen.getByRole('button', { name: 'View revision history' }),
  );
  expect(
    await screen.findByText(/Controlled moderation reason/),
  ).toBeInTheDocument();
  expect(mocks.history).toHaveBeenCalledWith('review-a');
  expect(
    screen.queryByRole('button', { name: 'Hide review' }),
  ).not.toBeInTheDocument();
});
it('shows a missing-audit result explicitly without inventing revisions', async () => {
  mocks.eligibility.mockResolvedValue(eligible(review));
  mocks.history.mockResolvedValue([]);
  showReview();
  await selectTarget();
  fireEvent.click(
    screen.getByRole('button', { name: 'View revision history' }),
  );
  expect(
    await screen.findByText(/No revision history was returned/),
  ).toBeInTheDocument();
});
it('surfaces a rejected duplicate and recovers its existing server record rather than claiming a new publication', async () => {
  let current: VendorReview | null = null;
  mocks.eligibility.mockImplementation(async () => eligible(current));
  mocks.create.mockImplementation(async () => {
    current = review;
    throw Error('Review already exists; use the audited edit route');
  });
  showReview();
  await selectTarget();
  fill();
  fireEvent.click(screen.getByRole('button', { name: 'Publish review' }));
  await screen.findByRole('button', { name: 'Save audited edit' });
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(
    screen.getByText('Review already exists; use the audited edit route'),
  ).toBeInTheDocument();
  expect(
    screen.queryByText('Your verified review is published.'),
  ).not.toBeInTheDocument();
});
it('does not reuse the prior business form or private eligibility after switching selected business', async () => {
  mocks.eligibility.mockImplementation(async (_id, business) =>
    eligible(null, business),
  );
  const { rerender, ui } = showReview();
  await selectTarget();
  fill();
  rerender(ui('buyer-b'));
  expect(await screen.findByLabelText('Business to review')).toHaveValue('');
  expect(screen.queryByLabelText('Comment (optional)')).not.toBeInTheDocument();
  await waitFor(() =>
    expect(mocks.eligibility).toHaveBeenCalledWith('cargo-a', 'buyer-b'),
  );
});
it('treats authorization failure as unavailable access instead of no-history or a successful review', async () => {
  mocks.eligibility.mockRejectedValue(
    Error('Only the business owner can rate this transaction'),
  );
  showReview();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Only the business owner',
  );
  expect(
    screen.queryByRole('button', { name: 'Publish review' }),
  ).not.toBeInTheDocument();
});
it('shows zero public history without a positive score and preserves a failed profile as an error with retry', async () => {
  mocks.profile
    .mockRejectedValueOnce(Error('Profile access denied'))
    .mockResolvedValue({
      data: [],
      offset: 0,
      limit: 20,
      metrics: {
        sampleCount: 0,
        overallMean: null,
        communicationMean: null,
        timelinessMean: null,
        status: 'NO_RATINGS',
        notice: 'Unrated transactions are not positive ratings.',
      },
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BusinessReviews businessId="seller-a" label="Seller A" />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'not a zero-rating result',
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Retry business reviews' }),
  );
  expect(await screen.findByText('No rating history')).toBeInTheDocument();
  expect(screen.getByText('0 published verified reviews')).toBeInTheDocument();
  expect(screen.queryByText(/\/ 5/)).not.toBeInTheDocument();
});
it('shows observed decimal means and paginates only real published review records', async () => {
  mocks.profile.mockImplementation(async (_id, offset) => ({
    data: offset
      ? [{ ...review, id: 'last-review' }]
      : Array.from({ length: 20 }, (_, i) => ({
          ...review,
          id: `review-${i}`,
        })),
    offset,
    limit: 20,
    metrics: {
      sampleCount: 21,
      overallMean: '4.00',
      communicationMean: '3.00',
      timelinessMean: '5.00',
      status: 'OBSERVED',
      notice: 'Controlled sample notice',
    },
  }));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BusinessReviews businessId="seller-a" label="Seller A" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Observed ratings')).toBeInTheDocument();
  expect(screen.getByText('4.00 / 5')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'More reviews' }));
  await waitFor(() =>
    expect(mocks.profile).toHaveBeenCalledWith('seller-a', 20),
  );
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'More reviews' })).toBeDisabled(),
  );
});
it('marks one to four ratings as a limited sample instead of an established reliability guarantee', async () => {
  mocks.profile.mockResolvedValue({
    data: [review],
    offset: 0,
    limit: 20,
    metrics: {
      sampleCount: 1,
      overallMean: '4.00',
      communicationMean: '3.00',
      timelinessMean: '5.00',
      status: 'LIMITED_SAMPLE',
      notice: 'Unrated transactions are not treated as positive ratings.',
    },
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <BusinessReviews businessId="seller-a" label="Seller A" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Limited sample')).toBeInTheDocument();
  expect(screen.getByText('1 published verified review')).toBeInTheDocument();
  expect(
    screen.getByText(/do not guarantee future performance/),
  ).toBeInTheDocument();
});

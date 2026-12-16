import { FleetLanguageProvider } from '@/app/language-provider';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FleetReliability, FleetTripReviews } from './FleetRatings';
import { httpClient } from '@/api/client/httpClient';
const scope = vi.hoisted(() => ({
  user: 'user-a',
  business: '00000000-0000-4000-8000-000000000001',
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
const tripId = '00000000-0000-4000-8000-000000000003',
  cargo = '00000000-0000-4000-8000-000000000004',
  subject = '00000000-0000-4000-8000-000000000005';
function mount(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrap = (node: React.ReactNode) => (
    <FleetLanguageProvider>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </FleetLanguageProvider>
  );
  return { ...render(wrap(ui)), wrap, client };
}
beforeEach(() => {
  scope.user = 'user-a';
  scope.business = '00000000-0000-4000-8000-000000000001';
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function mockEligibility(status = 'DELIVERED', alreadyReviewed = false) {
  vi.spyOn(httpClient, 'get').mockImplementation(async (path) =>
    path.includes('review-eligibility')
      ? ({
          consignmentId: cargo,
          reviewerBusinessId: scope.business,
          targets: [
            {
              businessId: subject,
              businessName: 'Mumbai Wholesale',
              alreadyReviewed,
            },
          ],
        } as never)
      : ({
          id: tripId,
          status,
          owner_business_id: scope.business,
          consignments: [
            {
              id: cargo,
              status: 'DELIVERED',
              public_ref: 'CON-1',
              seller_business_id: subject,
            },
          ],
        } as never),
  );
}
async function fill() {
  for (const field of ['Overall', 'Communication', 'Timeliness'])
    fireEvent.change(await screen.findByLabelText(`${field} score`), {
      target: { value: '4' },
    });
  fireEvent.change(screen.getByLabelText('Review comment (optional)'), {
    target: { value: 'Clear loading instructions' },
  });
}
it('shows no-history and limited samples from the metrics envelope with scoped caches', async () => {
  vi.spyOn(httpClient, 'get').mockResolvedValue({
    data: [],
    metrics: {
      sampleCount: 0,
      status: 'NO_RATINGS',
      overallMean: null,
      notice: 'No inferred positive score.',
    },
  });
  const view = mount(<FleetReliability />);
  expect(await screen.findByText(/No ratings yet/)).toBeInTheDocument();
  expect(httpClient.get).toHaveBeenCalledWith(
    expect.stringContaining(scope.business),
    { preserveEnvelope: true },
  );
  scope.business = '00000000-0000-4000-8000-000000000002';
  scope.user = 'user-b';
  vi.mocked(httpClient.get).mockResolvedValue({
    data: [],
    metrics: {
      sampleCount: 2,
      status: 'LIMITED_SAMPLE',
      overallMean: '4.50',
      communicationMean: '4',
      timelinessMean: '5',
      notice: 'Limited data',
    },
  });
  view.rerender(view.wrap(<FleetReliability />));
  expect(
    await screen.findByText('4.50 / 5 · 2 published reviews'),
  ).toBeInTheDocument();
  expect(screen.getByText(/Limited sample/)).toBeInTheDocument();
  expect(
    view.client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toContainEqual(['fleet', 'ratings', 'user-b', scope.business]);
});
it('preserves rejected entries, uses canonical targets and prevents duplicate pending submissions', async () => {
  mockEligibility();
  const post = vi
    .spyOn(httpClient, 'post')
    .mockRejectedValueOnce(new Error('Review service unavailable'));
  mount(<FleetTripReviews tripId={tripId} />);
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
  expect(
    await screen.findByText('Review service unavailable'),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Review comment (optional)')).toHaveValue(
    'Clear loading instructions',
  );
  let finish!: (v: { id: string }) => void;
  post.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const button = screen.getByRole('button', { name: 'Submit review' });
  fireEvent.submit(button.closest('form')!);
  fireEvent.submit(button.closest('form')!);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(
    screen.getByRole('button', { name: 'Submitting review…' }),
  ).toBeDisabled();
  expect(post).toHaveBeenLastCalledWith(
    '/api/v1/reviews',
    expect.objectContaining({
      reviewerBusinessId: scope.business,
      subjectBusinessId: subject,
      consignmentId: cargo,
      overall: 4,
    }),
  );
  finish({ id: 'review' });
  expect(
    await screen.findByText('Review confirmed by the server.'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Review submitted' }),
  ).toBeDisabled();
});
it('does not show review forms for incomplete trips and shows field errors before any write', async () => {
  mockEligibility('IN_PROGRESS');
  const post = vi.spyOn(httpClient, 'post');
  const view = mount(<FleetTripReviews tripId={tripId} />);
  expect(
    await screen.findByText(/No eligible completed transaction/),
  ).toBeInTheDocument();
  expect(screen.queryByRole('form')).toBeNull();
  view.unmount();
  mockEligibility();
  mount(<FleetTripReviews tripId={tripId} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Submit review' }));
  expect(
    await screen.findByText('Choose an overall score from 1 to 5.'),
  ).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it('does not allow a second review when the server reports an existing one', async () => {
  mockEligibility('DELIVERED', true);
  mount(<FleetTripReviews tripId={tripId} />);
  expect(
    await screen.findByText(
      'A review already exists for this business and consignment.',
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Review submitted' }),
  ).toBeDisabled();
});

it('clears the review form and ignores a late write after switching workspace', async () => {
  mockEligibility();
  let finish!: (v: { id: string }) => void;
  vi.spyOn(httpClient, 'post').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = mount(<FleetTripReviews tripId={tripId} />);
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
  await waitFor(() => expect(httpClient.post).toHaveBeenCalledTimes(1));
  scope.business = '00000000-0000-4000-8000-000000000002';
  scope.user = 'user-b';
  vi.mocked(httpClient.get).mockResolvedValue({
    id: tripId,
    status: 'IN_PROGRESS',
    owner_business_id: scope.business,
    consignments: [],
  });
  view.rerender(view.wrap(<FleetTripReviews tripId={tripId} />));
  expect(
    await screen.findByText(/No eligible completed transaction/),
  ).toBeInTheDocument();
  finish({ id: 'old-review' });
  await waitFor(() =>
    expect(screen.queryByText('Review confirmed by the server.')).toBeNull(),
  );
  expect(screen.queryByDisplayValue('Clear loading instructions')).toBeNull();
});

it('keeps labels and field IDs distinct for buyer and seller on the same completed consignment', async () => {
  mockEligibility();
  const base = vi.mocked(httpClient.get).getMockImplementation()!;
  vi.mocked(httpClient.get).mockImplementation(async (path, options) => {
    if (path.includes('review-eligibility'))
      return {
        consignmentId: cargo,
        reviewerBusinessId: scope.business,
        targets: [
          {
            businessId: subject,
            businessName: 'Mumbai Wholesale',
            alreadyReviewed: false,
          },
          {
            businessId: '00000000-0000-4000-8000-000000000006',
            businessName: 'Navi Mumbai Buyer',
            alreadyReviewed: false,
          },
        ],
      } as never;
    return base(path, options);
  });
  const view = mount(<FleetTripReviews tripId={tripId} />);
  expect(
    await screen.findByRole('form', {
      name: 'Review Mumbai Wholesale for CON-1',
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('form', { name: 'Review Navi Mumbai Buyer for CON-1' }),
  ).toBeInTheDocument();
  const ids = [...view.container.querySelectorAll('[id]')].map((n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(screen.getAllByLabelText('Overall score')).toHaveLength(2);
});

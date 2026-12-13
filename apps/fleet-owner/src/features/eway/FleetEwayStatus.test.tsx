import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
  act,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, it, expect, vi } from 'vitest';
import { FleetEwayStatus, evidenceStatus } from './FleetEwayStatus';
import { httpClient } from '@/api/client/httpClient';
const scope = vi.hoisted(() => ({ user: 'owner', business: 'fleet' }));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
const tripId = '550e8400-e29b-41d4-a716-446655440001';
const bill = {
  id: 'bill',
  decision_version: 1,
  bill_number: '123456789012',
  vehicle_number: 'MH01AB1234',
  status: 'MANUALLY_REVIEWED',
  issued_at: '2026-01-01',
  valid_until: '2099-01-01',
};
const evidence = {
  decision: { applicability: 'REQUIRED', version: 1 },
  bills: [bill],
};
function requests(path: string) {
  if (path.includes('/trips/'))
    return {
      id: tripId,
      owner_business_id: 'fleet',
      planned_vehicle_id: 'vehicle',
      assignments: [
        { status: 'ACKNOWLEDGED', driver_id: 'driver', vehicle_id: 'vehicle' },
      ],
      consignments: [
        { id: 'one', public_ref: 'CON-1' },
        { id: 'two', public_ref: 'CON-2' },
      ],
    };
  if (path.includes('/vehicles/'))
    return {
      id: 'vehicle',
      owner_business_id: 'fleet',
      registration_number: 'DL01AB1234',
      verification_status: 'DEMO',
    };
  if (path.includes('/drivers/'))
    return { id: 'driver', owner_business_id: 'fleet', kyc_status: 'APPROVED' };
  return evidence;
}
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const ui = () => (
    <QueryClientProvider client={client}>
      <FleetEwayStatus tripId={tripId} />
    </QueryClientProvider>
  );
  const view = render(ui());
  return { ...view, client, refreshScope: () => view.rerender(ui()) };
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  scope.user = 'owner';
  scope.business = 'fleet';
});
it('shows each consignment, mismatches and unavailable manual review without inventing compliance', async () => {
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) => requests(path) as never,
  );
  mount();
  expect(await screen.findByText('Consignment CON-1')).toBeInTheDocument();
  expect(screen.getByText('Consignment CON-2')).toBeInTheDocument();
  expect(screen.getAllByText(/EWAY_VEHICLE_MISMATCH/)).toHaveLength(2);
  expect(
    screen.getByText(/Driver review status unavailable/),
  ).toBeInTheDocument();
  expect(screen.getByText(/not government verification/)).toBeInTheDocument();
});
it('clears displayed evidence on failed refresh and retries', async () => {
  const get = vi
    .spyOn(httpClient, 'get')
    .mockImplementation(async (path) => requests(path) as never);
  mount();
  await screen.findByText('Consignment CON-1');
  get.mockRejectedValue(new Error('Offline'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh e-way readiness' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not refresh',
  );
  expect(screen.queryByText('Consignment CON-1')).not.toBeInTheDocument();
  get.mockImplementation(async (path) => requests(path) as never);
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh e-way readiness' }),
  );
  expect(await screen.findByText('Consignment CON-1')).toBeInTheDocument();
});
it('treats expiry, cancellation, stale decision version and supplied-only evidence as blockers', () => {
  expect(
    evidenceStatus({
      ...evidence,
      bills: [{ ...bill, valid_until: '2020-01-01' }],
    }),
  ).toContain('expired');
  expect(
    evidenceStatus({ ...evidence, bills: [{ ...bill, status: 'CANCELLED' }] }),
  ).toContain('cancelled');
  expect(
    evidenceStatus({
      ...evidence,
      bills: [{ ...bill, status: 'PARTY_SUPPLIED' }],
    }),
  ).toContain('independent manual review');
  expect(
    evidenceStatus({
      ...evidence,
      decision: { applicability: 'REQUIRED', version: 2 },
    }),
  ).toContain('EWAY_REQUIRED');
});
it('does not expose a different fleet workspace trip', async () => {
  vi.spyOn(httpClient, 'get').mockResolvedValue({
    id: tripId,
    owner_business_id: 'another',
  });
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not refresh',
  );
  expect(screen.queryByText('Consignment CON-1')).not.toBeInTheDocument();
});

function reviewed(path: string, ready = true) {
  const data = requests(path);
  if (path.includes('/drivers/') || path.includes('/vehicles/'))
    return {
      ...data,
      manualReviewReady: ready,
      manualReviewCheckedAt: new Date().toISOString(),
      manualReviewBlockers: ready
        ? []
        : [
            path.includes('/drivers/')
              ? 'CURRENT_INDEPENDENT_DRIVER_REVIEW_REQUIRED'
              : 'CURRENT_INDEPENDENT_VEHICLE_REVIEW_REQUIRED',
          ],
    };
  return data;
}
it('uses real HTTP data envelopes, private no-store reads and current review fields rather than legacy status', async () => {
  const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
    expect(options?.cache).toBe('no-store');
    return new Response(
      JSON.stringify({ data: reviewed(new URL(url).pathname) }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  });
  vi.stubGlobal('fetch', fetcher);
  mount();
  expect(
    await screen.findByText(/Driver: independently reviewed as of/),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Vehicle: independently reviewed as of/),
  ).toBeInTheDocument();
  expect(screen.getAllByText(/Server checked:/)).toHaveLength(2);
  expect(screen.getByText(/Legacy VERIFIED/)).toBeInTheDocument();
  expect(
    fetcher.mock.calls.filter(
      ([url]) => new URL(url).pathname === `/api/v1/trips/${tripId}`,
    ),
  ).toHaveLength(2);
});
it('recomputes approved to rejected/replaced review on refresh, preserving e-way evidence and safe corrective links', async () => {
  let ready = true;
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) => reviewed(path, ready) as never,
  );
  mount();
  await screen.findByText(/Driver: independently reviewed as of/);
  ready = false;
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh e-way readiness' }),
  );
  expect(
    await screen.findByText(/MANUAL_DOCUMENT_REVIEW_REQUIRED — Driver/),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/MANUAL_DOCUMENT_REVIEW_REQUIRED — Vehicle/),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(/Driver: independently reviewed/),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'View driver documents' }),
  ).toHaveAttribute('href', '/drivers/driver');
  expect(
    screen.getByRole('link', { name: 'View vehicle documents' }),
  ).toHaveAttribute('href', '/vehicles/vehicle');
  expect(screen.getByText('Consignment CON-1')).toBeInTheDocument();
});
it('never renders raw or staff-only blocker content from an inconsistent response', async () => {
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) =>
      ({
        ...reviewed(path),
        ...(path.includes('/drivers/')
          ? { manualReviewBlockers: ['SUSPECTED_FORGERY private-path'] }
          : {}),
      }) as never,
  );
  mount();
  await screen.findByText('Consignment CON-1');
  expect(
    screen.getByText(/Driver review status unavailable/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/SUSPECTED_FORGERY/)).not.toBeInTheDocument();
});
it('does not infer driver review when only a planned vehicle exists', async () => {
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) =>
      ({
        ...reviewed(path),
        ...(path.includes('/trips/') ? { assignments: [] } : {}),
      }) as never,
  );
  mount();
  expect(await screen.findByText(/Driver not assigned/)).toBeInTheDocument();
  expect(
    screen.getByText(/Vehicle: independently reviewed as of/),
  ).toBeInTheDocument();
});
it('reads the reassigned resources and rejects reassignment during an in-flight snapshot', async () => {
  let tripReads = 0;
  vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
    if (path.includes('/trips/')) {
      tripReads++;
      return {
        ...requests(path),
        ...(tripReads === 2
          ? {
              assignments: [
                {
                  status: 'ACKNOWLEDGED',
                  driver_id: 'replacement',
                  vehicle_id: 'replacement',
                },
              ],
            }
          : {}),
      } as never;
    }
    return reviewed(path) as never;
  });
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not refresh',
  );
  expect(
    screen.queryByText(/independently reviewed as of/),
  ).not.toBeInTheDocument();
});
it.each(['driver', 'vehicle'])(
  'rejects a wrong %s ID or workspace instead of displaying approval',
  async (party) => {
    vi.spyOn(httpClient, 'get').mockImplementation(
      async (path) =>
        ({
          ...reviewed(path),
          ...(path.includes(`/${party}s/`)
            ? { id: 'other-resource', owner_business_id: 'other-fleet' }
            : {}),
        }) as never,
    );
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not refresh',
    );
    expect(
      screen.queryByText(/independently reviewed as of/),
    ).not.toBeInTheDocument();
  },
);
it('hides approval when a resource refresh is denied and restores it only after a successful retry', async () => {
  let denied = false;
  vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
    if (denied && path.includes('/drivers/')) throw new Error('Forbidden');
    return reviewed(path) as never;
  });
  mount();
  await screen.findByText(/Driver: independently reviewed as of/);
  denied = true;
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh e-way readiness' }),
  );
  await screen.findByRole('alert');
  expect(
    screen.queryByText(/independently reviewed as of/),
  ).not.toBeInTheDocument();
  denied = false;
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh e-way readiness' }),
  );
  expect(
    await screen.findByText(/Driver: independently reviewed as of/),
  ).toBeInTheDocument();
});
it('discards late evidence and approvals after the user and workspace change', async () => {
  let release!: (value: unknown) => void;
  const waiting = new Promise((resolve) => {
    release = resolve;
  });
  vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
    if (path.includes('/drivers/')) return waiting as never;
    return reviewed(path) as never;
  });
  const view = mount();
  await waitFor(() =>
    expect(httpClient.get).toHaveBeenCalledWith(
      '/api/v1/drivers/driver',
      expect.anything(),
    ),
  );
  scope.user = 'replacement-owner';
  scope.business = 'replacement-fleet';
  view.refreshScope();
  await screen.findByRole('alert');
  await act(async () => {
    release(reviewed('/drivers/driver'));
    await waiting;
  });
  expect(
    screen.queryByText(/independently reviewed as of/),
  ).not.toBeInTheDocument();
  expect(screen.queryByText('Consignment CON-1')).not.toBeInTheDocument();
});
it('refresh uses the new assignment instead of the previous approved driver or vehicle', async () => {
  let replaced = false;
  const get = vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
    const base = reviewed(path);
    if (path.includes('/trips/') && replaced)
      return {
        ...base,
        assignments: [
          {
            status: 'PENDING_ACK',
            driver_id: 'new-driver',
            vehicle_id: 'new-vehicle',
          },
        ],
      } as never;
    if (path.includes('/new-'))
      return {
        ...base,
        id: path.endsWith('new-driver') ? 'new-driver' : 'new-vehicle',
        manualReviewReady: false,
        manualReviewBlockers: ['CURRENT_INDEPENDENT_VEHICLE_REVIEW_REQUIRED'],
      } as never;
    return base as never;
  });
  mount();
  await screen.findByText(/Driver: independently reviewed as of/);
  replaced = true;
  get.mockClear();
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh e-way readiness' }),
  );
  await screen.findByText(/MANUAL_DOCUMENT_REVIEW_REQUIRED — Driver/);
  expect(get).toHaveBeenCalledWith(
    '/api/v1/drivers/new-driver',
    expect.anything(),
  );
  expect(get).toHaveBeenCalledWith(
    '/api/v1/vehicles/new-vehicle',
    expect.anything(),
  );
  expect(get).not.toHaveBeenCalledWith(
    '/api/v1/drivers/driver',
    expect.anything(),
  );
});

it('removes the reviewed label when its server check ages, even before the next network response', async () => {
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) => reviewed(path) as never,
  );
  mount();
  await screen.findByText(/Driver: independently reviewed as of/);
  const later = Date.now() + 61_000;
  vi.spyOn(Date, 'now').mockReturnValue(later);
  expect(
    await screen.findByText(
      /Driver review check is out of date/,
      {},
      { timeout: 2500 },
    ),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(/Driver: independently reviewed as of/),
  ).not.toBeInTheDocument();
});

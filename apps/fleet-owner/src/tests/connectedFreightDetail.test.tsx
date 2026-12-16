import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthContext, type AuthContextType } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { TransportRequestDetailPage } from '@/app/(portal)/transport-requests/[id]/view';
import { mapTransportRequestFromDb } from '@/api/mappers/transportRequest.mapper';
import { transportRequestService } from '@/services/transportRequest.service';
import { freightEstimateService } from '@/services/freightEstimate.service';

const id = '550e8400-e29b-41d4-a716-446655440000';
const businessA = '550e8400-e29b-41d4-a716-446655440001';
const businessB = '550e8400-e29b-41d4-a716-446655440002';

function renderDetail(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider
        value={{ session: { userId: 'user-1' } } as AuthContextType}
      >
        <MemoryRouter initialEntries={[`/transport-requests/${id}`]}>
          <Routes>
            <Route
              path="/transport-requests/:id"
              element={<TransportRequestDetailPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

function createClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

afterEach(() => {
  vi.restoreAllMocks();
});

it('does not calculate a local rate-card estimate for a connected request', async () => {
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
    businessA,
  );
  const request = mapTransportRequestFromDb({
    id,
    owner_business_id: null,
    consignment_id: id,
    created_at: '2026-12-04T08:00:00Z',
    status: 'OPEN',
    origin: { city: 'Jaipur' },
    destination: { city: 'Delhi' },
    distance_km: 300,
  });
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    request,
  );
  const calculate = vi.spyOn(freightEstimateService, 'getEstimateForRequest');

  renderDetail(createClient());

  expect(
    await screen.findByTestId('transport-request-detail-page'),
  ).toBeInTheDocument();
  expect(screen.getByTestId('estimate-total-amount')).toHaveTextContent(
    'Amount unavailable',
  );
  expect(
    screen.getByRole('heading', { name: 'Freight unavailable' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Handling & Operational Notes').parentElement,
  ).toHaveTextContent('Not confirmed');
  expect(calculate).not.toHaveBeenCalled();
});

it('keeps confirmed detail visible when refresh fails and separates business caches', async () => {
  let businessId = businessA;
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockImplementation(
    () => businessId,
  );
  const request = mapTransportRequestFromDb({
    id,
    owner_business_id: null,
    consignment_id: id,
    created_at: '2026-12-04T08:00:00Z',
    status: 'OPEN',
    origin: { city: 'Jaipur' },
    destination: { city: 'Delhi' },
    distance_km: 300,
  });
  const getRequest = vi
    .spyOn(transportRequestService, 'getRequestById')
    .mockResolvedValueOnce(request)
    .mockRejectedValueOnce(new Error('Network unavailable'))
    .mockResolvedValueOnce(null);
  const client = createClient();
  const page = renderDetail(client);
  await screen.findByTestId('transport-request-detail-page');

  await client.refetchQueries({
    queryKey: ['fleet', 'transport-request', 'user-1', businessA, id],
  });
  await waitFor(() =>
    expect(
      screen
        .getAllByRole('alert')
        .some((alert) => alert.textContent?.includes('Network unavailable')),
    ).toBe(true),
  );
  expect(
    screen.getByTestId('transport-request-detail-page'),
  ).toBeInTheDocument();

  businessId = businessB;
  page.rerender(
    <QueryClientProvider client={client}>
      <AuthContext.Provider
        value={{ session: { userId: 'user-1' } } as AuthContextType}
      >
        <MemoryRouter initialEntries={[`/transport-requests/${id}`]}>
          <Routes>
            <Route
              path="/transport-requests/:id"
              element={<TransportRequestDetailPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  await screen.findByTestId('request-not-found');
  expect(getRequest).toHaveBeenCalledTimes(3);
  expect(
    client.getQueryData([
      'fleet',
      'transport-request',
      'user-1',
      businessA,
      id,
    ]),
  ).toEqual(request);
  expect(
    client.getQueryData([
      'fleet',
      'transport-request',
      'user-1',
      businessB,
      id,
    ]),
  ).toBeNull();
});

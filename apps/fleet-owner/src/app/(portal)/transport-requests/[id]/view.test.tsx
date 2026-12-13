import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { TransportRequestDetailPage } from './view';
import { transportRequestService } from '@/services/transportRequest.service';
import { mapTransportRequestFromDb } from '@/api/mappers/transportRequest.mapper';
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: 'owner' } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => 'fleet' },
}));
vi.mock('@/features/bank/FreightBankPayments', () => ({
  FreightBankInstructions: () => null,
}));
vi.mock('@/features/locations/RequestRoadPanel', () => ({
  RequestRoadPanel: () => null,
}));
vi.mock('@/features/vehicle-fit/VehicleFitPanel', () => ({
  RequestVehicleFit: () => null,
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('connects the API status and exact paise to request detail and pricing navigation', async () => {
  const request = mapTransportRequestFromDb({
    id: 'request',
    consignment_id: 'cargo',
    created_at: '2026-12-11T00:00:00Z',
    status: 'OPEN',
    freight_status: 'ACCEPTED',
    freight_amount_minor: '12345',
    freight_estimate: { amount_minor: '12345', source: 'PLATFORM_TARIFF' },
  });
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    request,
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={['/requests/request']}>
        <Routes>
          <Route
            path="/requests/:id"
            element={<TransportRequestDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByTestId('estimate-total-amount')).toHaveTextContent(
    '₹123.45',
  );
  expect(
    screen.getByRole('heading', { name: 'Accepted freight' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'View VT freight pricing' }),
  ).toHaveAttribute('href', '/quotes');
  expect(screen.queryByText('Estimated Total')).not.toBeInTheDocument();
});

import { afterEach, expect, it, vi } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RequestVehicleFit } from './VehicleFitPanel';
import * as service from './service';
const req = '11111111-1111-4111-8111-111111111111',
  biz = '22222222-2222-4222-8222-222222222222';
const data = () => ({
  requestId: req,
  requestStatus: 'ACCEPTED',
  consignmentId: biz,
  cargoVersion: 4,
  packingVersion: null,
  window: null,
  assessedAt: '2026-12-11T11:00:00Z',
  binding: false as const,
  candidates: [
    {
      vehicleId: '33333333-3333-4333-8333-333333333333',
      cargoVersion: 4,
      packingVersion: null,
      staticChecksPassed: false,
      reasons: ['PACKING_DECLARATION_REQUIRED', 'VOLUME_EXCEEDED'],
      windowAssessment: 'NOT_CHECKED' as const,
      physicalFitReviewRequired: true as const,
      scheduleAndReservationReviewRequired: true as const,
      binding: false as const,
    },
  ],
});
const client = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('shows unknown packing and independent volume failure without a reservation promise', async () => {
  vi.spyOn(service, 'readVehicleFit').mockResolvedValue(data());
  render(
    <QueryClientProvider client={client()}>
      <RequestVehicleFit requestId={req} userId="actor" businessId={biz} />
    </QueryClientProvider>,
  );
  await screen.findByText('Seller packing declaration is missing.');
  expect(
    screen.getByText('Packed volume exceeds cargo capacity (m³).'),
  ).toBeVisible();
  expect(screen.getByText('Schedule not checked.')).toBeVisible();
  expect(
    screen.getByRole('heading', {
      name: 'Vehicle fit preview — no reservation',
    }),
  ).toBeVisible();
});
it('validates paired planning times then submits a read-only explicit window', async () => {
  const read = vi.spyOn(service, 'readVehicleFit').mockResolvedValue(data());
  render(
    <QueryClientProvider client={client()}>
      <RequestVehicleFit requestId={req} userId="actor" businessId={biz} />
    </QueryClientProvider>,
  );
  await screen.findByText('Schedule not checked.');
  fireEvent.change(screen.getByLabelText('Planned start (local time)'), {
    target: { value: '2026-12-12T12:00' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Check fit and window' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Enter both planning times',
  );
  expect(read).toHaveBeenCalledOnce();
  fireEvent.change(screen.getByLabelText('Planned end (local time)'), {
    target: { value: '2026-12-12T13:00' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Check fit and window' }));
  await waitFor(() =>
    expect(read).toHaveBeenCalledWith(req, biz, {
      plannedStartAt: new Date('2026-12-12T12:00').toISOString(),
      plannedEndAt: new Date('2026-12-12T13:00').toISOString(),
    }),
  );
});
it('drops a previous actor snapshot on replacement and offers retry on a stale read', async () => {
  const read = vi
    .spyOn(service, 'readVehicleFit')
    .mockResolvedValueOnce(data())
    .mockRejectedValue(new Error('STALE_REQUEST: seller changed packing'));
  const queryClient = client();
  const ui = (actor: string) => (
    <QueryClientProvider client={queryClient}>
      <RequestVehicleFit requestId={req} userId={actor} businessId={biz} />
    </QueryClientProvider>
  );
  const rendered = render(ui('actor-a'));
  await screen.findByText('Seller packing declaration is missing.');
  rendered.rerender(ui('actor-b'));
  await screen.findByText(/STALE_REQUEST/);
  expect(
    screen.queryByText('Seller packing declaration is missing.'),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry fit preview' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
});

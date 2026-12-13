import { afterEach, expect, it, vi } from 'vitest';
import { httpClient } from '@/api/client/httpClient';
import { readVehicleFit } from './service';
const id = '11111111-1111-4111-8111-111111111111',
  business = '22222222-2222-4222-8222-222222222222';
export const fitFixture = () => ({
  requestId: id,
  requestStatus: 'ACCEPTED',
  consignmentId: '33333333-3333-4333-8333-333333333333',
  cargoVersion: 3,
  packingVersion: 1,
  window: null,
  assessedAt: '2026-12-11T10:00:00Z',
  binding: false as const,
  candidates: [
    {
      vehicleId: '44444444-4444-4444-8444-444444444444',
      cargoVersion: 3,
      packingVersion: 1,
      staticChecksPassed: true,
      reasons: [],
      windowAssessment: 'NOT_CHECKED' as const,
      physicalFitReviewRequired: true as const,
      scheduleAndReservationReviewRequired: true as const,
      binding: false as const,
    },
  ],
});
afterEach(() => vi.restoreAllMocks());
it('reads the private actual API projection and paired planning window', async () => {
  const window = {
    plannedStartAt: '2026-12-12T10:00:00Z',
    plannedEndAt: '2026-12-12T12:00:00Z',
  };
  const data = {
    ...fitFixture(),
    window,
    candidates: fitFixture().candidates.map((c) => ({
      ...c,
      windowAssessment: 'NO_RECORDED_CONFLICT',
    })),
  };
  const get = vi.spyOn(httpClient, 'get').mockResolvedValue(data);
  expect(await readVehicleFit(id, business, window)).toEqual(data);
  expect(get).toHaveBeenCalledWith(
    `/api/v1/transport-requests/${id}/vehicle-fit-preview`,
    { params: { businessId: business, ...window }, cache: 'no-store' },
  );
});
it.each([
  'wrong-request',
  'binding',
  'revision',
  'missing-packing',
  'duplicate',
  'window',
])('rejects unsafe %s fit data', async (kind) => {
  const data: any = fitFixture();
  if (kind === 'wrong-request') data.requestId = business;
  if (kind === 'binding') data.binding = true;
  if (kind === 'revision') data.candidates[0].cargoVersion = 2;
  if (kind === 'missing-packing') data.candidates[0].packingVersion = null;
  if (kind === 'duplicate') data.candidates.push(data.candidates[0]);
  if (kind === 'window')
    data.window = {
      plannedStartAt: '2026-12-12T10:00:00Z',
      plannedEndAt: '2026-12-12T12:00:00Z',
    };
  vi.spyOn(httpClient, 'get').mockResolvedValue(data);
  await expect(readVehicleFit(id, business)).rejects.toThrow();
});
it('propagates stale-request and outage failures without an invented passing result', async () => {
  vi.spyOn(httpClient, 'get').mockRejectedValue(
    new Error('STALE_REQUEST: cargo changed'),
  );
  await expect(readVehicleFit(id, business)).rejects.toThrow('STALE_REQUEST');
});

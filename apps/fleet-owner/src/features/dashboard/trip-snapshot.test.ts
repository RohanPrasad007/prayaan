import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  nextDashboardStop,
  loadDashboardTrip,
  loadDashboardGps,
  type TripSnapshot,
} from './trip-snapshot';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
const stop = (id: string, sequence: number, kind: string) => ({
  id,
  sequence,
  kind,
  address: { label: id },
});
const single = (): TripSnapshot => ({
  id: 'trip',
  owner_business_id: 'business',
  version: 1,
  status: 'ACKNOWLEDGED',
  stops: [stop('pickup', 0, 'PICKUP'), stop('drop', 1, 'DROP')],
  consignments: [{ id: 'cargo', status: 'ASSIGNED' }],
  events: [],
});
afterEach(() => vi.restoreAllMocks());
describe('read-only next stop evidence', () => {
  it('uses booked two-stop pickup, then requires departure plus in-transit cargo before showing drop', () => {
    const t = single();
    expect(nextDashboardStop(t)?.id).toBe('pickup');
    t.status = 'IN_PROGRESS';
    expect(nextDashboardStop(t)).toBeNull();
    t.events = [{ kind: 'TRIP_STARTED' }];
    t.consignments[0].status = 'IN_TRANSIT';
    expect(nextDashboardStop(t)?.id).toBe('drop');
    t.status = 'DELIVERED';
    expect(nextDashboardStop(t)).toBeNull();
  });
  it('requires an explicit contiguous completed prefix for pooled routes; malformed/out-of-order/legacy plans stay unknown', () => {
    const t = single();
    t.stops.push(stop('extra', 2, 'DROP'));
    t.status = 'IN_PROGRESS';
    expect(nextDashboardStop(t)).toBeNull();
    t.events = [{ kind: 'POOL_STOP_COMPLETED', details: { stopId: 'pickup' } }];
    expect(nextDashboardStop(t)?.id).toBe('drop');
    t.events.push({
      kind: 'POOL_STOP_COMPLETED',
      details: { stopId: 'extra' },
    });
    expect(nextDashboardStop(t)).toBeNull();
    t.stops[0].sequence = 8;
    expect(nextDashboardStop(t)).toBeNull();
  });
  it('rejects stale business responses and another business trip rather than caching them as current', async () => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business',
    );
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      ...single(),
      owner_business_id: 'other',
    });
    await expect(loadDashboardTrip('trip', 'business')).rejects.toThrow();
    vi.mocked(httpClient.get).mockResolvedValue(single());
    vi.mocked(apiOwnerRepository.getActiveBusinessId).mockReturnValue('other');
    await expect(loadDashboardTrip('trip', 'business')).rejects.toThrow();
  });
  it('rejects mismatched GPS scope and preserves absence rather than fabricating a ping', async () => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business',
    );
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      tripId: 'other',
      latest: null,
      stale: true,
    });
    await expect(loadDashboardGps('trip', 'business')).rejects.toThrow();
    vi.mocked(httpClient.get).mockResolvedValue({
      tripId: 'trip',
      latest: null,
      stale: true,
    });
    expect((await loadDashboardGps('trip', 'business')).latest).toBeNull();
  });
});

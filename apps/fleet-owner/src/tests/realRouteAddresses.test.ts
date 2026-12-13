import { beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/api/client/httpClient';
import { ApiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';

const origin = {
  city: 'mumbai',
  locationName: 'Mumbai warehouse',
  address: 'Gate 2',
  pincode: '400001',
  latitude: 19.07,
  longitude: 72.87,
};
const destination = { city: 'navi mumbai', address: 'APMC Market' };
const options = {
  vehicleId: 'vehicle-1',
  rateCardId: 'card-1',
  legs: [{ distanceM: 25000, tollsMinor: 0, consignmentIds: ['cargo-1'] }],
};
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
    'business-1',
  );
});
describe('real dispatch stops', () => {
  it('sends actual confirmation with no fabricated optional note', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      version: 3,
      consignments: [{ id: 'cargo-1', origin, destination }],
    });
    const post = vi
      .spyOn(httpClient, 'post')
      .mockResolvedValue({ source: 'ROAD_PROVIDER' });
    await new ApiAssignmentRepository().planRoadRoute('trip-1', {
      vehicleId: 'vehicle-1',
      operatorReviewConfirmed: true,
    });
    expect(post.mock.calls[0][1]).toMatchObject({
      operatorReviewConfirmed: true,
      cargoFitReview: { confirmed: true },
    });
    expect(post.mock.calls[0][1]).not.toHaveProperty('operatorReviewNote');
    expect(post.mock.calls[0][1].cargoFitReview).not.toHaveProperty('note');
  });
  it('requires explicit consent before creating a trip or any dispatch side effect', async () => {
    const post = vi.spyOn(httpClient, 'post');
    await expect(
      new ApiAssignmentRepository().assignVehicleAndDriver({
        transportRequestId: 'request',
        vehicleId: 'vehicle',
        driverId: 'driver',
        operatorReviewNote: 'A long note is not checkbox consent.',
      }),
    ).rejects.toThrow('Confirm physical fit');
    expect(post).not.toHaveBeenCalled();
  });
  it('sends booked gates and cargo membership for server road calculation, without invented distances, tolls or rates', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      version: 3,
      consignments: [{ id: 'cargo-1', origin, destination }],
    });
    const post = vi
      .spyOn(httpClient, 'post')
      .mockResolvedValue({ source: 'ROAD_PROVIDER' });
    await new ApiAssignmentRepository().planRoadRoute('trip-1', {
      vehicleId: 'vehicle-1',
      operatorReviewConfirmed: true,
      operatorReviewNote: 'Reviewed gates, access restrictions and cargo fit.',
    });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/trips/trip-1/route/road',
      expect.objectContaining({
        expectedTripVersion: 3,
        stops: [
          { kind: 'PICKUP', address: origin },
          { kind: 'DROP', address: destination },
        ],
        legs: [{ consignmentIds: ['cargo-1'] }],
        operatorReviewConfirmed: true,
      }),
      { idempotencyKey: expect.stringMatching(/^road_route-.+/) },
    );
    expect(post.mock.calls[0][1]).not.toHaveProperty('rateCardId');
    expect(post.mock.calls[0][1].legs[0]).not.toHaveProperty('distanceM');
    expect(post.mock.calls[0][1].legs[0]).not.toHaveProperty('tollsMinor');
  });
  it('requires an operator review before committing a road route', async () => {
    const post = vi.spyOn(httpClient, 'post');
    await expect(
      new ApiAssignmentRepository().planRoadRoute('trip-1', options),
    ).rejects.toThrow('Confirm physical fit');
    expect(post).not.toHaveBeenCalled();
  });
  it('blocks missing booked cargo instead of inventing endpoints', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      version: 1,
      consignments: [],
    });
    const post = vi.spyOn(httpClient, 'post');
    await expect(
      new ApiAssignmentRepository().planRoadRoute('trip-1', {
        ...options,
        operatorReviewConfirmed: true,
        operatorReviewNote: 'Reviewed gates and physical loading fit.',
      }),
    ).rejects.toThrow('Confirm booked pickup');
    expect(post).not.toHaveBeenCalled();
  });
  it('does not resume an unrelated planned trip after a closed-request error', async () => {
    const post = vi
      .spyOn(httpClient, 'post')
      .mockRejectedValue(
        Object.assign(new Error('REQUEST_CLOSED'), { code: 'REQUEST_CLOSED' }),
      );
    vi.spyOn(httpClient, 'get').mockImplementation(async (path: string) => {
      if (path.endsWith('/dispatch-state'))
        return {
          requestId: 'request-1',
          businessId: 'business-1',
          mode: 'RESUME',
          reason: null,
          assignmentId: null,
          trip: {
            id: 'other-trip',
            version: 1,
            status: 'PLANNED',
            plannedStartAt: '2026-12-12T09:01:00Z',
            plannedEndAt: '2026-12-13T09:01:00Z',
            requestIds: ['request-1'],
          },
        };
      if (path.includes('/transport-requests/'))
        return { consignment_id: 'wanted' };
      if (path === '/api/v1/trips')
        return [{ id: 'other-trip', status: 'PLANNED' }];
      return {
        id: 'other-trip',
        version: 1,
        status: 'PLANNED',
        owner_business_id: 'business-1',
        consignments: [{ id: 'someone-else' }],
        legs: [],
        stops: [],
      };
    });
    await expect(
      new ApiAssignmentRepository().assignVehicleAndDriver({
        operatorReviewConfirmed: true,
        transportRequestId: 'request-1',
        vehicleId: 'vehicle-1',
        driverId: 'driver-1',
      }),
    ).rejects.toThrow('outside this dispatch selection');
    expect(post).not.toHaveBeenCalled();
  });
});

import { useQuery } from '@tanstack/react-query';
import { httpClient } from '@/api/client/httpClient';

export type PoolingTrip = {
  id: string;
  public_ref: string;
  vehicle_id: string;
  registration_number: string;
  driver_name: string;
  accepting_pool_loads: boolean;
  planningEligible?: boolean;
  blocker?: { code: string; responsibleRole: string } | null;
  gpsReady?: boolean;
  gpsCapturedAt?: string | null;
  gpsAccuracyM?: number | null;
  gpsAgeSeconds?: number | null;
};
export type PickupProximity = {
  radiusM: number;
  metric: string;
  truckDistanceM: number | null;
  remainingRouteDistanceM: number | null;
  withinRange: boolean;
  routeGeometryStatus: string;
  status: string;
};
export type PickupSearch = {
  radiusM: number;
  metric: string;
  tripId: string | null;
  status: string;
  routeGeometryStatus: string;
  gpsMaximumAccuracyM: number;
  gpsMaximumAgeSeconds: number;
};
export type PoolingRequest = {
  id: string;
  public_ref: string;
  origin: { city?: string };
  destination: { city?: string };
  weight_kg: string;
  volume_m3: string;
  hidden: boolean;
  planningEligible: boolean;
  pickupReady: boolean;
  pickupState?: string;
  pickupProximity?: PickupProximity | null;
  target_pickup_at?: string | null;
  blocker?: { code: string; responsibleRole: string } | null;
};
export function usePoolingDiscovery(
  businessId: string,
  userId: string,
  selection: {
    requestId?: string;
    tripId?: string;
    searchTripId?: string;
    tripOffset?: number;
    requestOffset?: number;
  } = {},
) {
  return useQuery({
    queryKey: ['fleet', 'active-pooling', userId, businessId, selection],
    queryFn: () =>
      httpClient.get<{
        trips: PoolingTrip[];
        requests: PoolingRequest[];
        pickupSearch?: PickupSearch;
        pagination?: {
          tripHasMore: boolean;
          requestHasMore: boolean;
          nextTripOffset: number | null;
          nextRequestOffset: number | null;
        };
      }>('/api/v1/fleet/pooling', { params: { businessId, ...selection } }),
    enabled: !!businessId && !!userId,
    refetchInterval: 15000,
  });
}

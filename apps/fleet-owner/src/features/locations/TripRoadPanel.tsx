'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { RoadGeometry } from './RoadGeometry';
import { roadSegments } from './road-provenance';
export function TripRoadPanel({ tripId }: { tripId: string }) {
  const { session } = useAuth(),
    businessId = apiOwnerRepository.getActiveBusinessId() ?? '',
    userId = session?.user?.userId ?? session?.userId ?? '';
  if (!userId || !businessId || !/^[0-9a-f-]{36}$/i.test(tripId)) return null;
  return (
    <TripRoadDetail
      key={`${userId}:${businessId}:${tripId}`}
      tripId={tripId}
      userId={userId}
      businessId={businessId}
    />
  );
}
function TripRoadDetail({
  tripId,
  userId,
  businessId,
}: {
  tripId: string;
  userId: string;
  businessId: string;
}) {
  const query = useQuery({
    queryKey: ['fleet', 'trip-road', userId, businessId, tripId],
    enabled: Boolean(userId && businessId && tripId),
    refetchOnMount: 'always',
    queryFn: async () => {
      const trip = await httpClient.get<{
        id: string;
        owner_business_id: string;
        version: number;
        stops: {
          id: string;
          sequence: number;
          kind: string;
          address: Record<string, unknown>;
        }[];
        legs: Record<string, unknown>[];
      }>(`/api/v1/trips/${encodeURIComponent(tripId)}`);
      if (
        trip.owner_business_id !== businessId ||
        trip.id !== tripId ||
        !Array.isArray(trip.stops) ||
        !Array.isArray(trip.legs)
      )
        throw new Error('Trip is not in the selected Fleet business.');
      return trip;
    },
  });
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">Booked route</h2>
      <button
        className="underline"
        type="button"
        onClick={() => void query.refetch()}
      >
        Refresh route
      </button>
      {query.isPending && <p>Loading route…</p>}
      {query.error && (
        <p role="alert">Could not refresh road data. {query.error.message}</p>
      )}
      {query.data && (
        <>
          <RoadGeometry
            segments={roadSegments(query.data.legs)}
            version={query.data.version}
            stops={query.data.stops}
          />
        </>
      )}
      <Link
        className="underline"
        href={`/operations/address-changes?tripId=${encodeURIComponent(tripId)}`}
      >
        Audit or correct an eligible predeparture route
      </Link>
    </section>
  );
}

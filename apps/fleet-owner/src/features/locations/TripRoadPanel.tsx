'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { RoadGeometry } from './RoadGeometry';
import { roadSegments } from './road-provenance';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
      <h2 className="font-semibold">{vt('med4fc6a4de59')}</h2>
      <button
        className="underline"
        type="button"
        onClick={() => void query.refetch()}
      >
        {vt('mff2542aa492e')}
      </button>
      {query.isPending && <p>{vt('m30dcee57882e')}</p>}
      {query.error && (
        <p role="alert">
          {vt('m5c713bd4151e')} {workflowError(query.error.message)}
        </p>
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
        {vt('m3c2f827fff94')}
      </Link>
    </section>
  );
}

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
import { httpClient } from '@/api/client/httpClient';

type Invitation = {
  id: string;
  request_id: string;
  trip_id: string;
  trip_ref: string;
  registration_number: string;
  cargo_ref: string;
  pickup_city: string | null;
  delivery_city: string | null;
  approach_distance_m: string | number;
  extra_distance_m: string | number;
  extra_duration_seconds: string | number;
  remaining_weight_kg: string | number;
  remaining_volume_m3: string | number;
  qualified_at: string;
  expires_at: string;
};
type Inbox = {
  invitations: Invitation[];
  hasMore: boolean;
  nextOffset: number | null;
  outcomes: { outcome: string; count: number }[];
  notice: string;
};
export function PoolInvitations(props: { businessId: string; userId: string }) {
  return (
    <InvitationInbox key={`${props.userId}:${props.businessId}`} {...props} />
  );
}
function InvitationInbox({
  businessId,
  userId,
}: {
  businessId: string;
  userId: string;
}) {
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ['fleet', 'pool-invitations', userId, businessId, offset],
    queryFn: () =>
      httpClient.get<Inbox>('/api/v1/fleet/pooling/invitations', {
        params: { businessId, offset },
      }),
    enabled: !!businessId && !!userId,
    refetchInterval: 15000,
  });
  if (!businessId || !userId) return null;
  const rows =
    query.data?.invitations.filter(
      (i) => Date.parse(i.expires_at) > Date.now(),
    ) ?? [];
  return (
    <section
      aria-label="Automatic pickup invitations"
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Suggested pickups for your trucks</h2>
        <button
          type="button"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Refresh suggestions
        </button>
      </div>
      <p className="text-sm text-slate-600">
        Road-checked suggestions, ranked by approach distance within this
        business. Matching checks trucks incrementally. These invitations
        reserve no capacity; obtain a fresh preview and review physical fit
        before assigning.
      </p>
      {query.isPending && <p role="status">Checking current invitations...</p>}
      {query.isError ? (
        <p role="alert">
          Suggestions could not be refreshed. Use Refresh suggestions before
          opening an invitation.
        </p>
      ) : (
        <>
          {query.isSuccess && !rows.length && (
            <p>
              No current qualified invitations. Candidates may still be
              checking, expired, unavailable or outside the current road, timing
              and capacity policy. Manual pooling remains available below.
            </p>
          )}
          <ul className="space-y-3">
            {rows.map((i) => (
              <li key={i.id} className="space-y-1 rounded border p-3">
                <h3 className="font-medium">
                  {i.registration_number} · {i.cargo_ref}
                </h3>
                <p>
                  {i.pickup_city || 'Booked pickup'} to{' '}
                  {i.delivery_city || 'Booked delivery'} · Trip {i.trip_ref}
                </p>
                <p className="text-sm">
                  Road approach{' '}
                  {(Number(i.approach_distance_m) / 1000).toFixed(1)} km · Extra
                  driving {(Number(i.extra_distance_m) / 1000).toFixed(1)} km /{' '}
                  {Math.ceil(Number(i.extra_duration_seconds) / 60)} minutes
                </p>
                <p className="text-sm">
                  Remaining capacity:{' '}
                  {Number(i.remaining_weight_kg).toLocaleString()} kg /{' '}
                  {Number(i.remaining_volume_m3).toFixed(2)} m³. Checked{' '}
                  {new Date(i.qualified_at).toLocaleTimeString()}; expires{' '}
                  {new Date(i.expires_at).toLocaleTimeString()}.
                </p>
                <Link
                  to={`/transport-requests?poolRequestId=${encodeURIComponent(i.request_id)}&poolTripId=${encodeURIComponent(i.trip_id)}`}
                >
                  Review this truck and pickup
                </Link>
              </li>
            ))}
          </ul>
          {!!query.data?.outcomes.length && (
            <details>
              <summary>Recent checks for this business</summary>
              <ul>
                {query.data.outcomes.map((o) => (
                  <li key={o.outcome}>
                    {o.outcome.replace(/_/g, ' ')}: {o.count}
                  </li>
                ))}
              </ul>
              <p>
                These are recent checks, not a guarantee that all trucks have
                been evaluated. A new GPS fix or cargo update can change the
                outcome.
              </p>
            </details>
          )}
          {(offset > 0 || query.data?.hasMore) && (
            <div className="flex gap-4">
              <button
                type="button"
                disabled={!offset || query.isFetching}
                onClick={() => setOffset(Math.max(0, offset - 20))}
              >
                Previous suggestions
              </button>
              <button
                type="button"
                disabled={!query.data?.hasMore || query.isFetching}
                onClick={() => setOffset(query.data!.nextOffset!)}
              >
                More suggestions
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

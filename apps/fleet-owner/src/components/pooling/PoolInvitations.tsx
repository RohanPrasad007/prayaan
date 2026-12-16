'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/navigation';
import { httpClient } from '@/api/client/httpClient';
import {
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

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
      aria-label={vt('m09d4e2dc9de1')}
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{vt('m019e350333de')}</h2>
        <button
          type="button"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {vt('m1e4d3096cccb')}
        </button>
      </div>
      <p className="text-sm text-slate-600">{vt('m87778e93bce4')}</p>
      {query.isPending && <p role="status">{vt('me4ea1112cac5')}</p>}
      {query.isError ? (
        <p role="alert">{vt('m2cd77d91dccf')}</p>
      ) : (
        <>
          {query.isSuccess && !rows.length && <p>{vt('m780b65017a30')}</p>}
          <ul className="space-y-3">
            {rows.map((i) => (
              <li key={i.id} className="space-y-1 rounded border p-3">
                <h3 className="font-medium">
                  {i.registration_number} · {i.cargo_ref}
                </h3>
                <p>
                  {i.pickup_city || vt('mf2056e866136')} {vt('m663ea1bfffe5')}{' '}
                  {i.delivery_city || vt('m13362ee8c9cf')} {vt('ma9680e06be89')}{' '}
                  {i.trip_ref}
                </p>
                <p className="text-sm">
                  {vt('m57693b153600')}{' '}
                  {(Number(i.approach_distance_m) / 1000).toFixed(1)}{' '}
                  {vt('m7bded26ca1f3')}{' '}
                  {(Number(i.extra_distance_m) / 1000).toFixed(1)} km /{' '}
                  {Math.ceil(Number(i.extra_duration_seconds) / 60)}{' '}
                  {vt('m90e63d85fa1a')}
                </p>
                <p className="text-sm">
                  {vt('m4e8ccf795315')}{' '}
                  {Number(i.remaining_weight_kg).toLocaleString(workflowLocale)}{' '}
                  kg / {Number(i.remaining_volume_m3).toFixed(2)}{' '}
                  {vt('m413b9f01d1a8')}{' '}
                  {new Date(i.qualified_at).toLocaleTimeString(workflowLocale)}
                  {vt('mfcbec64060f2')}{' '}
                  {new Date(i.expires_at).toLocaleTimeString(workflowLocale)}.
                </p>
                <Link
                  to={`/transport-requests?poolRequestId=${encodeURIComponent(i.request_id)}&poolTripId=${encodeURIComponent(i.trip_id)}`}
                >
                  {vt('mbb8491d641f7')}
                </Link>
              </li>
            ))}
          </ul>
          {!!query.data?.outcomes.length && (
            <details>
              <summary>{vt('mfb5cabe15621')}</summary>
              <ul>
                {query.data.outcomes.map((o) => (
                  <li key={o.outcome}>
                    {o.outcome.replace(/_/g, ' ')}: {o.count}
                  </li>
                ))}
              </ul>
              <p>{vt('mcf06ecd73c26')}</p>
            </details>
          )}
          {(offset > 0 || query.data?.hasMore) && (
            <div className="flex gap-4">
              <button
                type="button"
                disabled={!offset || query.isFetching}
                onClick={() => setOffset(Math.max(0, offset - 20))}
              >
                {vt('m6b5c24d1aec3')}
              </button>
              <button
                type="button"
                disabled={!query.data?.hasMore || query.isFetching}
                onClick={() => setOffset(query.data!.nextOffset!)}
              >
                {vt('mf9048bbaf8ad')}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { addressLabel } from '@vt/ui/components/address-change-review';
import { httpClient } from '@/api/client/httpClient';
import { RoadGeometry } from './RoadGeometry';
import { roadSegments } from './road-provenance';
import { endpointStops } from './road-map-model';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface RequestRoadProps {
  userId: string;
  businessId: string;
  consignmentId: string;
  origin: unknown;
  destination: unknown;
}
export function RequestRoadPanel(props: RequestRoadProps) {
  if (!props.userId || !props.businessId || !props.consignmentId) return null;
  return (
    <RequestRoadDetail
      key={`${props.userId}:${props.businessId}:${props.consignmentId}`}
      {...props}
    />
  );
}
function RequestRoadDetail({
  userId,
  businessId,
  consignmentId,
  origin,
  destination,
}: RequestRoadProps) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const [requested, setRequested] = useState(false);
  const query = useQuery({
    queryKey: [
      'fleet',
      'request-road',
      userId,
      businessId,
      consignmentId,
      origin,
      destination,
    ],
    enabled: requested && Boolean(userId && businessId && consignmentId),
    retry: false,
    queryFn: () =>
      httpClient.get<Record<string, unknown>>(
        `/api/v1/consignments/${consignmentId}/road-route`,
      ),
  });
  const route = query.data;
  return (
    <section
      className="space-y-3 rounded border p-4"
      aria-label={vt('m4b52a3d315d9')}
    >
      <h3 className="font-semibold">{vt('me959023600a6')}</h3>
      {[
        ['Pickup', origin],
        ['Delivery', destination],
      ].map(([label, value]) => {
        const gate =
          value && typeof value === 'object'
            ? (value as Record<string, unknown>)
            : {};
        return (
          <div key={String(label)}>
            <p>
              {String(label)}: {addressLabel(gate)}
            </p>
            <p className="text-xs">
              {gate.sourceLocationId
                ? vt('md5ea6d731aa2', {
                    v0: String(gate.sourceLocationId),
                    v1: String(gate.sourceLocationVersion ?? '—'),
                  })
                : vt('m29a153a27622')}{' '}
              · {String(gate.confirmationStatus ?? 'UNCONFIRMED')} ·{' '}
              {String(gate.coordinateSource ?? 'UNKNOWN')}
            </p>
          </div>
        );
      })}
      <p>{vt('m8e6490cc2456')}</p>
      <Button
        type="button"
        variant="outline"
        disabled={query.isFetching}
        onClick={() => {
          if (requested) void query.refetch();
          else setRequested(true);
        }}
      >
        {query.isFetching ? vt('madfb64775604') : vt('m8b739b7cfd76')}
      </Button>
      {query.error && (
        <p role="alert">
          {workflowError(query.error.message)} {vt('mb8bd0529b6a4')}
        </p>
      )}
      {route?.status === 'UNAVAILABLE' && (
        <p role="status">
          {vt('m80fe1f4657fe')} {String(route.reason)}
          {vt('ma75a8a0b7e30')}
        </p>
      )}
      {route?.status === 'AVAILABLE' && (
        <RoadGeometry
          stops={endpointStops(origin, destination)}
          segments={roadSegments([{ ...route, source: 'ROAD_PROVIDER' }])}
        />
      )}
    </section>
  );
}

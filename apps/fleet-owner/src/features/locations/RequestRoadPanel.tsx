'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { addressLabel } from '@vt/ui/components/address-change-review';
import { httpClient } from '@/api/client/httpClient';
import { RoadGeometry } from './RoadGeometry';
import { roadSegments } from './road-provenance';
import { endpointStops } from './road-map-model';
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
      aria-label="Booked gates and road reference"
    >
      <h3 className="font-semibold">
        Booked gates and directed road reference
      </h3>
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
                ? `Gate ${gate.sourceLocationId} · version ${gate.sourceLocationVersion}`
                : 'Legacy gate identity incomplete'}{' '}
              · {String(gate.confirmationStatus ?? 'UNCONFIRMED')} ·{' '}
              {String(gate.coordinateSource ?? 'UNKNOWN')}
            </p>
          </div>
        );
      })}
      <p>
        This is a current provider reference, separate from the accepted freight
        snapshot and saved trip route. A coverage radius is not road distance.
        No estimate changes the buyer-approved amount.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={query.isFetching}
        onClick={() => {
          if (requested) void query.refetch();
          else setRequested(true);
        }}
      >
        {query.isFetching
          ? 'Calculating road reference…'
          : 'Calculate / refresh directed road reference'}
      </Button>
      {query.error && (
        <p role="alert">
          {query.error.message} No replacement distance is invented.
        </p>
      )}
      {route?.status === 'UNAVAILABLE' && (
        <p role="status">
          Road reference unavailable: {String(route.reason)}. Review the booked
          gates or retry later.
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

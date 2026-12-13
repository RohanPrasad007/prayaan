'use client';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { addressLabel } from '@vt/ui/components/address-change-review';
import { httpClient, generateIdempotencyKey } from '@/api/client/httpClient';
import {
  correctedGateStops,
  correctedGateLegs,
  type GateCargo,
} from './corrected-trip-plan';

export function CorrectedTripPlanner({
  businessId,
  userId,
  audit,
  refresh,
}: {
  businessId: string;
  userId: string;
  refresh: () => Promise<unknown>;
  audit: {
    trip: { id: string; version: number; planned_vehicle_id: string | null };
    cargo: GateCargo[];
    stops: unknown[];
  };
}) {
  let problem = '';
  let initial: ReturnType<typeof correctedGateStops> = [];
  try {
    initial = correctedGateStops(audit.cargo);
  } catch (e) {
    problem = e instanceof Error ? e.message : 'Review the booked gates first.';
  }
  const [stops, setStops] = useState(initial),
    [vehicleId, setVehicleId] = useState(''),
    [driverId, setDriverId] = useState('');
  const [note, setNote] = useState(''),
    [reviewed, setReviewed] = useState(false);
  const resources = useQuery({
    queryKey: ['fleet', 'correction-resources', userId, businessId],
    enabled: Boolean(userId && businessId),
    queryFn: async () => {
      const [vehicles, drivers] = await Promise.all([
        httpClient.get<
          { id: string; registration_number: string; status: string }[]
        >('/api/v1/vehicles', { params: { businessId } }),
        httpClient.get<{ id: string; full_name: string; status: string }[]>(
          '/api/v1/drivers',
          { params: { businessId } },
        ),
      ]);
      return { vehicles, drivers };
    },
  });
  const body = () => ({
    expectedTripVersion: audit.trip.version,
    stops: stops.map(({ kind, address, splitDropId }) => ({
      kind,
      address,
      ...(splitDropId ? { splitDropId } : {}),
    })),
    legs: correctedGateLegs(audit.cargo, stops),
  });
  const preview = useMutation({
    mutationFn: () =>
      httpClient.post<{
        distanceM: number;
        durationSeconds: number;
        truckSafe: boolean;
      }>('/api/v1/trips/' + audit.trip.id + '/route/road-preview', body()),
  });
  const commit = useMutation({
    mutationFn: () =>
      httpClient.post(
        '/api/v1/trips/' + audit.trip.id + '/route/road',
        {
          ...body(),
          vehicleId,
          operatorReviewConfirmed: true,
          operatorReviewNote: note.trim(),
          cargoFitReview: { confirmed: true, note: note.trim() },
        },
        { idempotencyKey: generateIdempotencyKey('corrected-road') },
      ),
    onSuccess: refresh,
    onError: refresh,
  });
  const assign = useMutation({
    mutationFn: () =>
      httpClient.post(
        '/api/v1/trips/' + audit.trip.id + '/assign',
        { vehicleId: audit.trip.planned_vehicle_id, driverId },
        { idempotencyKey: generateIdempotencyKey('corrected-assign') },
      ),
    onSuccess: refresh,
    onError: refresh,
  });
  const error =
    resources.error ?? preview.error ?? commit.error ?? assign.error;
  const busy = preview.isPending || commit.isPending || assign.isPending;
  if (problem) return <p role="status">{problem}</p>;
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h2 className="font-semibold">
        Rebuild and dispatch this corrected trip
      </h2>
      <p>
        First have each buyer accept replacement freight and arrange current
        e-way evidence. Server eligibility, bank-credit, document, capacity and
        schedule checks remain mandatory.
      </p>
      {error && (
        <p role="alert">
          {error instanceof Error ? error.message : 'Could not plan this trip.'}
        </p>
      )}
      {audit.stops.length === 0 ? (
        <>
          <p>
            Review the stop order below. This initial order puts pickups before
            deliveries; it is not an optimized route. No client-entered distance
            or price is used.
          </p>
          <ol className="space-y-2">
            {stops.map((s, i) => (
              <li key={s.key}>
                {i + 1}. {s.kind}: {addressLabel(s.address)}{' '}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || i === 0}
                  onClick={() => {
                    const next = [...stops];
                    [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
                    setStops(next);
                    preview.reset();
                    setReviewed(false);
                  }}
                >
                  Move earlier
                </Button>
              </li>
            ))}
          </ol>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => preview.mutate()}
          >
            Preview provider road route
          </Button>
          {preview.data && (
            <p role="status">
              Provider road preview:{' '}
              {(preview.data.distanceM / 1000).toFixed(1)} km. Car-profile
              estimate, not truck certification. Geoapify/ORS and OpenStreetMap
              attribution applies. Commit recalculates and revalidates.
            </p>
          )}
          <label className="block">
            Vehicle
            <select
              className="block rounded border p-2"
              value={vehicleId}
              onChange={(e) => {
                setVehicleId(e.target.value);
                setReviewed(false);
              }}
            >
              <option value="">Choose a vehicle</option>
              {resources.data?.vehicles
                .filter((v) => v.status === 'AVAILABLE')
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registration_number}
                  </option>
                ))}
            </select>
          </label>
          <label className="block">
            Physical fit and truck-road review (20–1,000 characters)
            <textarea
              className="block w-full rounded border p-2"
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            I checked this stop order, real cargo fit, road access and the
            planned time window.
          </label>
          <Button
            disabled={
              busy ||
              !preview.data ||
              !vehicleId ||
              !reviewed ||
              note.trim().length < 20
            }
            onClick={() => commit.mutate()}
          >
            Save reviewed road route
          </Button>
        </>
      ) : (
        <>
          <p>
            Route saved for vehicle{' '}
            {resources.data?.vehicles.find(
              (v) => v.id === audit.trip.planned_vehicle_id,
            )?.registration_number ?? audit.trip.planned_vehicle_id}
            . The new Driver must acknowledge a fresh assignment.
          </p>
          <label className="block">
            Driver
            <select
              className="block rounded border p-2"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
            >
              <option value="">Choose a driver</option>
              {resources.data?.drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} · {d.status}
                </option>
              ))}
            </select>
          </label>
          <Button
            disabled={busy || !driverId || !audit.trip.planned_vehicle_id}
            onClick={() => assign.mutate()}
          >
            Create fresh assignment
          </Button>
        </>
      )}
    </section>
  );
}

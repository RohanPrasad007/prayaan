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
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
      <h2 className="font-semibold">{vt('mb77bcc2c3123')}</h2>
      <p>{vt('m0a7116c09204')}</p>
      {error && (
        <p role="alert">
          {error instanceof Error ? workflowError(error) : vt('m9c07d7a91bac')}
        </p>
      )}
      {audit.stops.length === 0 ? (
        <>
          <p>{vt('mfde612b00d39')}</p>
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
                  {vt('m736612d4d0a9')}
                </Button>
              </li>
            ))}
          </ol>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => preview.mutate()}
          >
            {vt('m6f807c5b13a6')}
          </Button>
          {preview.data && (
            <p role="status">
              {vt('m49604f8bfcf2')} {(preview.data.distanceM / 1000).toFixed(1)}{' '}
              {vt('ma7866e296392')}
            </p>
          )}
          <label className="block">
            {vt('ma62394ba4acc')}
            <select
              className="block rounded border p-2"
              value={vehicleId}
              onChange={(e) => {
                setVehicleId(e.target.value);
                setReviewed(false);
              }}
            >
              <option value="">{vt('mca614cc6111a')}</option>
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
            {vt('m6a73f82c7a54')}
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
            {vt('m24c5c7c26c62')}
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
            {vt('m1ce0146b0148')}
          </Button>
        </>
      ) : (
        <>
          <p>
            {vt('m6c8326d7f0ab')}{' '}
            {resources.data?.vehicles.find(
              (v) => v.id === audit.trip.planned_vehicle_id,
            )?.registration_number ?? audit.trip.planned_vehicle_id}
            {vt('m6169a15fc68d')}
          </p>
          <label className="block">
            {vt('m9fe4c68ec20d')}
            <select
              className="block rounded border p-2"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
            >
              <option value="">{vt('m2dbb01117ca0')}</option>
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
            {vt('m7c1b1c735ac2')}
          </Button>
        </>
      )}
    </section>
  );
}

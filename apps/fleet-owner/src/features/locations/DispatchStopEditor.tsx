'use client';
import { useEffect, useState } from 'react';
import { Button } from '@vt/ui/components/button';
import { addressLabel } from '@vt/ui/components/address-change-review';
import {
  correctedGateStops,
  correctedGateLegs,
  type GateCargo,
} from './corrected-trip-plan';
import type {
  RouteStopPayload,
  RouteLegPayload,
} from '@/api/repositories/apiAssignment.repository';
export interface DispatchStopPlan {
  stops: RouteStopPayload[];
  legs: RouteLegPayload[];
}

/** The parent keys this editor by booked cargo/gate versions, never by city or PIN. */
export function DispatchStopEditor({
  cargo,
  onChange,
}: {
  cargo: GateCargo[];
  onChange: (plan: DispatchStopPlan | null) => void;
}) {
  let problem = '';
  let initial: ReturnType<typeof correctedGateStops> = [];
  try {
    initial = correctedGateStops(cargo);
  } catch (error) {
    problem = error instanceof Error ? error.message : 'Review booked gates.';
  }
  const [stops, setStops] = useState(initial);
  const [confirmed, setConfirmed] = useState(false);
  let legs: RouteLegPayload[] = [];
  try {
    if (!problem) legs = correctedGateLegs(cargo, stops);
  } catch (error) {
    problem = error instanceof Error ? error.message : 'Review the stop order.';
  }
  const fingerprint = JSON.stringify({ stops, legs, problem, confirmed });
  useEffect(() => {
    onChange(
      !problem && confirmed
        ? {
            stops: stops.map(({ kind, address, splitDropId }) => ({
              kind,
              address,
              ...(splitDropId ? { splitDropId } : {}),
            })),
            legs,
          }
        : null,
    );
    // This fingerprint includes every ordered stop, leg membership and confirmation state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fingerprint, onChange]);
  function move(index: number, offset: number) {
    const next = [...stops];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setStops(next);
    setConfirmed(false);
  }
  return (
    <section
      aria-label="Booked route stop editor"
      className="space-y-3 rounded-lg border p-4"
    >
      <h2 className="font-semibold">Confirm the actual booked stop order</h2>
      <p>
        Gates are immutable booking snapshots. Same-city and same-PIN gates
        remain distinct. Correct an address through Gate reviews before
        handover; changing a saved base does not change a booking.
      </p>
      {problem && <p role="alert">{problem}</p>}
      <ol className="space-y-3">
        {stops.map((s, index) => (
          <li key={s.key} className="rounded border p-3">
            <p>
              {index + 1}. {s.kind} — {addressLabel(s.address)}
            </p>
            <p className="text-xs">
              Gate {String(s.address.sourceLocationId)} · version{' '}
              {String(s.address.sourceLocationVersion)} · user confirmed · cargo{' '}
              {s.cargoIds.join(', ')}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={index === 0}
                onClick={() => move(index, -1)}
                aria-label={`Move stop ${index + 1} earlier`}
              >
                Earlier
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={index === stops.length - 1}
                onClick={() => move(index, 1)}
                aria-label={`Move stop ${index + 1} later`}
              >
                Later
              </Button>
            </div>
          </li>
        ))}
      </ol>
      {!problem && (
        <ul>
          {legs.map((l, i) => (
            <li key={i}>
              Leg {i + 1}: cargo {l.consignmentIds.join(', ')}. Server checks
              weight, volume and package capacity on this leg.
            </li>
          ))}
        </ul>
      )}
      <p>
        Directed road distance and geometry will be calculated by the server for
        these gates. No client distance, toll, rate card or provisional cargo is
        submitted. Provider car routes still require an operator review of truck
        access and physical loading fit.
      </p>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={Boolean(problem)}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        I reviewed every pickup, delivery and loaded leg in this order.
      </label>
    </section>
  );
}

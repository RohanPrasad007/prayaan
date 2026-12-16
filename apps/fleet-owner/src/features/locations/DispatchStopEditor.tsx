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
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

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
      aria-label={vt('mc3434eb6ee67')}
      className="space-y-3 rounded-lg border p-4"
    >
      <h2 className="font-semibold">{vt('m1dca113ea386')}</h2>
      <p>{vt('m55aaca5eb896')}</p>
      {problem && <p role="alert">{problem}</p>}
      <ol className="space-y-3">
        {stops.map((s, index) => (
          <li key={s.key} className="rounded border p-3">
            <p>
              {index + 1}. {s.kind} — {addressLabel(s.address)}
            </p>
            <p className="text-xs">
              {vt('mfa77a5252d38')} {String(s.address.sourceLocationId)}{' '}
              {vt('m01ed56b70902')} {String(s.address.sourceLocationVersion)}{' '}
              {vt('m6bc1f63ae266')} {s.cargoIds.join(', ')}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={index === 0}
                onClick={() => move(index, -1)}
                aria-label={vt('mab668721949c', { v0: index + 1 })}
              >
                {vt('me10ae9907401')}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={index === stops.length - 1}
                onClick={() => move(index, 1)}
                aria-label={vt('m37de6e2c2acf', { v0: index + 1 })}
              >
                {vt('m73b6e48a1b55')}
              </Button>
            </div>
          </li>
        ))}
      </ol>
      {!problem && (
        <ul>
          {legs.map((l, i) => (
            <li key={i}>
              {vt('m7c94ee113e1b')} {i + 1}
              {vt('m82e7a313e5f9')} {l.consignmentIds.join(', ')}
              {vt('me434e9f09e02')}
            </li>
          ))}
        </ul>
      )}
      <p>{vt('m0ca1610ecb4f')}</p>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={Boolean(problem)}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        {vt('m6ff8ba7dac7f')}
      </label>
    </section>
  );
}

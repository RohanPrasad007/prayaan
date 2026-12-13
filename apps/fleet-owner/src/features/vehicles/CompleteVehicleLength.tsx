import { useEffect, useRef, useState } from 'react';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { Button } from '@/components/common/Button';
import type { FleetVehicleRecord } from '@vt/api-contract';

/** Deliberately separate from the general specification-edit form. */
export function CompleteVehicleLength({
  vehicleId,
  businessId,
  onSaved,
  length,
}: {
  length: string;
  vehicleId: string;
  businessId: string;
  onSaved: () => void;
}) {
  const [note, setNote] = useState(''),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const active = useRef(true),
    lock = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const inScope = () =>
    active.current && apiOwnerRepository.getActiveBusinessId() === businessId;
  const disabledReason =
    !/^\d+(?:\.\d{1,2})?$/.test(length.trim()) ||
    Number(length) <= 0 ||
    Number(length) > 999999.99
      ? 'Enter a positive measured cargo length in metres, with at most two decimals.'
      : note.trim().length < 20 || note.trim().length > 1000
        ? `Add a measurement and fit audit note (20–1000 characters; currently ${note.trim().length}).`
        : !confirmed
          ? 'Confirm that you measured the length and reviewed the assigned cargo fit.'
          : '';
  const valid = !disabledReason;
  const submit = async () => {
    if (lock.current || !valid || !inScope()) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      const saved = await httpClient.post<FleetVehicleRecord>(
        `/api/v1/vehicles/${encodeURIComponent(vehicleId)}/complete-cargo-length`,
        {
          maxCargoLengthM: Number(length),
          auditNote: note.trim(),
          measuredAndReviewed: true,
        },
      );
      if (!inScope()) return;
      if (
        saved.id !== vehicleId ||
        saved.owner_business_id !== businessId ||
        Number(saved.max_cargo_length_m) !== Number(length)
      )
        throw Error(
          'The saved value could not be confirmed. Refresh the vehicle before retrying.',
        );
      onSaved();
    } catch (e) {
      if (inScope())
        setMessage(
          `${e instanceof Error ? e.message : 'Completion could not be confirmed.'} Refresh the vehicle to reconcile before retrying; no automatic repeat was sent.`,
        );
    } finally {
      lock.current = false;
      if (inScope()) setBusy(false);
    }
  };
  return (
    <section
      aria-label="Complete missing vehicle details"
      className="space-y-3 rounded-card border border-line bg-white p-6 sm:col-span-2 md:col-span-3"
    >
      <h2 className="font-bold">Complete missing vehicle details</h2>
      <p>
        For an already assigned truck before departure only. This action fills a
        missing length, rechecks all attached cargo and the current route, and
        records your audit note without cancelling the assignment. Existing
        values and other specifications cannot change here.
      </p>
      <p>
        Use the Usable cargo length (m) field above. Current entry:{' '}
        <strong>
          {length || 'Not entered'}
          {length ? ' m' : ''}
        </strong>
        .
      </p>
      <p>
        Metres measure length; m³ measures volume. Do not copy the volume or
        infer this value from the vehicle model.
      </p>
      {Number(length) > 25 && (
        <p role="alert">
          Double-check the units: you entered {length} metres. Confirm this is a
          measured internal length, not volume or centimetres.
        </p>
      )}
      <label className="block">
        Measurement and fit audit note (20–1000 characters)
        <textarea
          value={note}
          disabled={busy}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          className="block w-full rounded border p-2"
        />
      </label>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={busy}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        I measured the usable length and reviewed the current assigned cargo
        fit. This is not a change to the route, freight or other truck
        specifications.
      </label>
      {disabledReason && (
        <p id="length-completion-reason" role="status">
          {disabledReason}
        </p>
      )}
      <Button
        type="button"
        aria-describedby={
          disabledReason ? 'length-completion-reason' : undefined
        }
        disabled={!valid || busy}
        onClick={() => void submit()}
      >
        {busy
          ? 'Checking and saving…'
          : 'Complete missing length and recheck assignment'}
      </Button>
      {message && <p role="alert">{message}</p>}
      <Button
        type="button"
        variant="secondary"
        disabled={busy}
        onClick={onSaved}
      >
        Refresh vehicle state
      </Button>
    </section>
  );
}

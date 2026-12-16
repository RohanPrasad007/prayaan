'use client';
import { useEffect, useRef, useState } from 'react';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { Button } from '@/components/common/Button';
import type { FleetVehicleRecord } from '@vt/api-contract';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

/** Deliberately separate from the general specification-edit form. */
export function CompleteVehicleLength({
  vehicleId,
  businessId,
  onSaved,
  length,
  onCompleted,
  onBusyChange,
}: {
  length: string;
  onCompleted?: () => void;
  onBusyChange?: (busy: boolean) => void;
  vehicleId: string;
  businessId: string;
  onSaved: () => void;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
  useEffect(() => {
    setConfirmed(false);
  }, [length]);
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
    onBusyChange?.(true);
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
      onCompleted?.();
      onSaved();
    } catch (e) {
      if (inScope())
        setMessage(
          `${e instanceof Error ? e.message : 'Completion could not be confirmed.'} Refresh the vehicle to reconcile before retrying; no automatic repeat was sent.`,
        );
    } finally {
      lock.current = false;
      if (inScope()) {
        setBusy(false);
        onBusyChange?.(false);
      }
    }
  };
  return (
    <section
      aria-label={vt('mf2d021e69b54')}
      className="col-span-full space-y-3 rounded-card border border-line bg-white p-6"
    >
      <h2 className="font-bold">{vt('mf2d021e69b54')}</h2>
      <p>{vt('m4fd6f86f339d')}</p>
      <p>
        {vt('m82972d645e6b')}{' '}
        <strong>
          {length || vt('m18d90dcf6103')}
          {length ? ' m' : ''}
        </strong>
        .
      </p>
      <p>{vt('m337e4802a68c')}</p>
      {Number(length) > 25 && (
        <p role="alert">
          {vt('m18ea10c62c81')} {length} {vt('md6bb47ff091d')}
        </p>
      )}
      <label className="block">
        {vt('mfbdd7045695b')}
        <textarea
          value={note}
          disabled={busy}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          rows={4}
          aria-describedby="length-completion-reason"
          className="block w-full rounded-lg border border-line p-3"
        />
      </label>
      <label className="flex min-h-11 items-start gap-3 rounded-lg bg-sand-canvas p-3">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={busy}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        {vt('me37ad1ad8d8b')}
      </label>
      {disabledReason && (
        <p id="length-completion-reason" role="status">
          {workflowText(disabledReason)}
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
        {busy ? vt('mff6df1f41eb5') : vt('m574ac979ea7d')}
      </Button>
      {message && <p role="alert">{workflowText(message)}</p>}
      <Button
        type="button"
        variant="secondary"
        disabled={busy}
        onClick={onSaved}
      >
        {vt('m7c1eb1c6cf38')}
      </Button>
    </section>
  );
}

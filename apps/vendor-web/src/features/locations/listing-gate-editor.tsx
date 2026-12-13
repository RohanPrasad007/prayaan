'use client';
import { useEffect, useRef, useState } from 'react';
import { vtFetch } from '@/lib/api-client';
import type { ProductListing } from '@/types/product';
import { OperationalPin, type GateAddress } from './operational-pin';
export function ListingGateEditor({
  product,
  onSaved,
}: {
  product: ProductListing;
  onSaved: () => void;
}) {
  const [gate, setGate] = useState<GateAddress>({
    city: '',
    address: product.originLocation || '',
  });
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const lock = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const save = async () => {
    if (!gate.pin || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await vtFetch(`/api/v1/lots/${product.id}/origin-location`, {
        method: 'PUT',
        body: JSON.stringify(gate.pin),
      });
      if (live.current) {
        setMessage(
          'Listing pickup gate saved. Existing booked shipments are unchanged.',
        );
        onSaved();
      }
    } catch (e) {
      if (live.current)
        setMessage(
          e instanceof Error ? e.message : 'Could not save pickup gate.',
        );
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  };
  return (
    <section
      aria-label="Listing pickup gate"
      className="space-y-3 border-t pt-4"
    >
      <h3 className="font-semibold">Listing pickup gate</h3>
      <p className="text-sm">
        Applies to new bookings. Change an existing shipment through its
        address-change review.
      </p>
      <label className="block">
        Pickup city
        <input
          className="block w-full border p-2"
          value={gate.city}
          onChange={(e) =>
            setGate({ ...gate, city: e.target.value, pin: undefined })
          }
        />
      </label>
      <label className="block">
        Pickup address
        <input
          className="block w-full border p-2"
          value={gate.address}
          onChange={(e) =>
            setGate({ ...gate, address: e.target.value, pin: undefined })
          }
        />
      </label>
      <OperationalPin
        {...gate}
        kind="PICKUP_GATE"
        value={gate.pin}
        onChange={(pin) => setGate({ ...gate, pin })}
        onAddressChange={setGate}
      />
      <button
        type="button"
        className="min-h-11 rounded border px-3"
        disabled={!gate.pin || busy}
        onClick={() => void save()}
      >
        {busy ? 'Saving pickup gate…' : 'Save listing pickup gate'}
      </button>
      {message && <p role="status">{message}</p>}
    </section>
  );
}

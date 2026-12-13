'use client';
import { useState } from 'react';
import { OperationalPin, type GateAddress } from './operational-pin';
import { useWorkspace } from '@/features/workspace/workspace-context';
export function BusinessGates() {
  const { activeBusinessId, currentUser } = useWorkspace();
  return <GateLibrary key={`${currentUser?.userId}:${activeBusinessId}`} />;
}
function GateLibrary() {
  const [kind, setKind] = useState<'PICKUP_GATE' | 'DELIVERY_GATE'>(
    'PICKUP_GATE',
  );
  const [gate, setGate] = useState<GateAddress>({ city: '', address: '' });
  return (
    <section
      aria-label="Operational gates"
      className="space-y-3 rounded-lg border bg-card p-5"
    >
      <h2 className="text-lg font-semibold">Saved Gates / Warehouses</h2>
      <p className="text-sm">
        Save actual loading/unloading entrances for listings, RFQs and checkout.
        These do not change your legal, tax or billing address, or any existing
        booking.
      </p>
      <label className="block">
        Gate purpose
        <select
          className="block min-h-11 w-full border p-2"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as typeof kind);
            setGate({ city: '', address: '' });
          }}
        >
          <option value="PICKUP_GATE">Pickup / loading</option>
          <option value="DELIVERY_GATE">Delivery / unloading</option>
        </select>
      </label>
      <label className="block">
        Gate city
        <input
          className="block min-h-11 w-full border p-2"
          value={gate.city}
          maxLength={100}
          onChange={(e) =>
            setGate({ ...gate, city: e.target.value, pin: undefined })
          }
        />
      </label>
      <label className="block">
        Gate address
        <input
          className="block min-h-11 w-full border p-2"
          value={gate.address}
          maxLength={500}
          onChange={(e) =>
            setGate({ ...gate, address: e.target.value, pin: undefined })
          }
        />
      </label>
      <OperationalPin
        {...gate}
        kind={kind}
        value={gate.pin}
        onChange={(pin) => setGate({ ...gate, pin })}
        onAddressChange={setGate}
      />
    </section>
  );
}

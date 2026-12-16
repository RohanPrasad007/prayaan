'use client';
import { useState } from 'react';
import { MapPin, Package, Truck } from 'lucide-react';
import { OperationalPin, type GateAddress } from './operational-pin';
import { useWorkspace } from '@/features/workspace/workspace-context';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function BusinessGates() {
  const { activeBusinessId, currentUser } = useWorkspace();
  return <GateLibrary key={`${currentUser?.userId}:${activeBusinessId}`} />;
}
function GateLibrary() {
  const vt = useWorkflowMessages();
  const workflowText = useWorkflowPresentation();

  const { activeWorkspace } = useWorkspace();
  const [purpose, setPurpose] = useState(() =>
    activeWorkspace === 'BUYER' ? 'DELIVERY_GATE' : 'PICKUP_GATE',
  );
  return (
    <section
      aria-label={vt('m1dafa7420ce2')}
      className="overflow-hidden rounded-2xl border bg-card shadow-sm"
    >
      <div className="space-y-4 border-b p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <MapPin aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">{vt('m2817db0bd556')}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {vt('mb52314a3c316')}
            </p>
          </div>
        </div>
        <div
          aria-label={vt('m4f8a60d3441c')}
          className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1"
        >
          {[
            { kind: 'PICKUP_GATE', label: 'Pickup / loading', icon: Package },
            {
              kind: 'DELIVERY_GATE',
              label: 'Delivery / unloading',
              icon: Truck,
            },
          ].map(({ kind, label, icon: Icon }) => (
            <button
              key={kind}
              type="button"
              aria-pressed={purpose === kind}
              onClick={() => setPurpose(kind)}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${purpose === kind ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-background'}`}
            >
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {workflowText(label)}
            </button>
          ))}
        </div>
      </div>
      {/* Keep each purpose mounted so switching never silently destroys its draft. Account/business changes remount the library. */}
      {(['PICKUP_GATE', 'DELIVERY_GATE'] as const).map((kind) => (
        <div key={kind} hidden={purpose !== kind}>
          <PurposeLocations kind={kind} />
        </div>
      ))}
    </section>
  );
}
function PurposeLocations({ kind }: { kind: 'PICKUP_GATE' | 'DELIVERY_GATE' }) {
  const [gate, setGate] = useState<GateAddress>({ city: '', address: '' });
  return (
    <OperationalPin
      {...gate}
      kind={kind}
      value={gate.pin}
      onChange={(pin) => setGate((current) => ({ ...current, pin }))}
      onAddressChange={setGate}
      presentation="library"
    />
  );
}

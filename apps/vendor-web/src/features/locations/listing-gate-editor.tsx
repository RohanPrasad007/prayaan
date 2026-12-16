'use client';
import { useEffect, useRef, useState } from 'react';
import { vtFetch } from '@/lib/api-client';
import type { ProductListing } from '@/types/product';
import { OperationalPin, type GateAddress } from './operational-pin';
import { useListingEditorState } from '@/features/listings/components/listing-editor-state';
import type { VendorLotDetail } from '@vt/api-contract';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function ListingGateEditor({
  product,
  onSaved,
}: {
  product: ProductListing;
  onSaved: () => void;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const [gate, setGate] = useState<GateAddress>({
    city: '',
    address: product.originLocation || '',
  });
  const [savedPin, setSavedPin] = useState('');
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
  useListingEditorState(
    'Pickup',
    Boolean(gate.pin && JSON.stringify(gate.pin) !== savedPin),
    busy,
  );
  const save = async () => {
    if (!gate.pin || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      const updated = await vtFetch<VendorLotDetail>(
        `/api/v1/lots/${product.id}/origin-location`,
        {
          method: 'PUT',
          body: JSON.stringify(gate.pin),
        },
      );
      const origin = updated.data?.origin_location as
        | { sourceLocationId?: string; sourceLocationVersion?: number }
        | undefined;
      if (
        updated.data?.id !== product.id ||
        updated.data.seller_business_id !== product.sellerId ||
        origin?.sourceLocationId !== gate.pin.locationId ||
        origin.sourceLocationVersion !== gate.pin.version
      )
        throw Error(
          'Pickup update could not be confirmed. Reload this listing before retrying.',
        );
      if (live.current) {
        setSavedPin(JSON.stringify(gate.pin));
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
      aria-label={vt('m0f88e67ccce2')}
      className="space-y-3 border-t pt-4"
    >
      <h3 className="font-semibold">{vt('m0f88e67ccce2')}</h3>
      <p className="text-sm">{vt('md7c41dc71c04')}</p>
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
        {busy ? vt('mbc78412571d6') : vt('mf0b4f8728242')}
      </button>
      {message && <p role="status">{workflowText(message)}</p>}
    </section>
  );
}

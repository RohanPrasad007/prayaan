'use client';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  VendorLotDetail,
  VendorLotPackingSelection,
} from '@vt/api-contract';
import type { ProductListing } from '@/types/product';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vtFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { ListingPackingFields } from './listing-packing-fields';
import { useListingEditorState } from '@/features/listings/components/listing-editor-state';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export function ListingPackingEditor({
  product,
  onSaved,
}: {
  product: ProductListing;
  onSaved: () => void;
}) {
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedEditor
      key={`${activeBusinessId}:${product.id}`}
      product={product}
      businessId={activeBusinessId}
      onSaved={onSaved}
    />
  );
}
function ScopedEditor({
  product,
  businessId,
  onSaved,
}: {
  product: ProductListing;
  businessId: string;
  onSaved: () => void;
}) {
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const client = useQueryClient(),
    lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [draft, setDraft] = useState<{
    version: number;
    links: readonly VendorLotPackingSelection[];
  } | null>(null);
  const [valid, setValid] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const key = ['listing-packing', businessId, product.id] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async () =>
      (await vtFetch<VendorLotDetail>(`/api/v1/lots/${product.id}`)).data,
    enabled: Boolean(businessId && businessId === product.sellerId),
  });
  useListingEditorState('Packing', Boolean(draft), busy);
  if (!businessId || businessId !== product.sellerId)
    return <p role="alert">{vt('ma301d2ca0325')}</p>;
  if (query.isError)
    return (
      <section>
        <p role="alert">
          {vt('mecb8616db5ac')} {workflowError(query.error.message)}
          {vt('m3e67c956acc6')}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void query.refetch()}
        >
          {vt('m3c07d2ad5c97')}
        </Button>
      </section>
    );
  if (!query.data) return <p role="status">{vt('mfb64ebc89bbc')}</p>;
  const lot = query.data;
  if (lot.seller_business_id !== businessId)
    return <p role="alert">{vt('mb172266578f3')}</p>;
  const links =
    draft?.links ??
    (lot.packing_profiles ?? []).map((p) => ({
      profileId: p.profileId,
      profileVersion: p.profileVersion,
      isDefault: p.isDefault,
    }));
  const stale = Boolean(draft && draft.version !== lot.version);
  return (
    <section className="flex flex-col gap-3" aria-label={vt('m9baf32a956ff')}>
      <ListingPackingFields
        key={lot.unit_code}
        businessId={businessId}
        unit={lot.unit_code}
        value={links}
        linkedProfiles={lot.packing_profiles ?? []}
        onChange={(links) =>
          setDraft((previous) => ({
            version: previous?.version ?? lot.version,
            links,
          }))
        }
        onValidityChange={setValid}
        disabled={busy || stale || lot.status === 'ARCHIVED'}
      />
      {stale && <p role="alert">{vt('mdc189a0d3650')}</p>}
      <Button
        type="button"
        disabled={
          !valid ||
          busy ||
          stale ||
          !draft ||
          !lot.version ||
          lot.status === 'ARCHIVED'
        }
        onClick={async () => {
          if (lock.current || !valid || !draft || stale) return;
          lock.current = true;
          setBusy(true);
          setMessage('');
          try {
            const updated = await vtFetch<VendorLotDetail>(
              `/api/v1/lots/${lot.id}`,
              {
                method: 'PATCH',
                body: JSON.stringify({
                  expectedVersion: draft.version,
                  packingProfiles: draft.links,
                }),
              },
            );
            if (!alive.current) return;
            if (
              updated.data?.id !== lot.id ||
              updated.data.seller_business_id !== businessId ||
              !Number.isInteger(updated.data.version) ||
              updated.data.version <= draft.version
            )
              throw Error(
                'Listing packing response could not be confirmed. Reload before retrying.',
              );
            client.setQueryData(key, updated.data);
            setDraft(null);
            onSaved();
            setMessage(
              'Listing packing saved. Existing booked consignment snapshots remain unchanged.',
            );
          } catch (error) {
            if (!alive.current) return;
            setMessage(
              error instanceof Error
                ? error.message
                : 'Packing could not be saved. Refresh the listing before retrying.',
            );
          } finally {
            lock.current = false;
            if (alive.current) setBusy(false);
          }
        }}
      >
        {busy ? vt('mafccc8ca265b') : vt('m6db5d0ff6d51')}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setDraft(null);
          setMessage('');
          await query.refetch();
        }}
      >
        {vt('m3c07d2ad5c97')}
      </Button>
      {message && <p role="status">{workflowText(message)}</p>}
    </section>
  );
}

'use client';
import { useCallback, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ProductListing } from '@/types/product';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { listingService } from '@/services';
import { vendorQueryKeys } from '@/features/query/keys';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ListingPackingEditor } from '@/features/packing/listing-packing-editor';
import { SalePackEditor } from '@/features/wholesale/sale-pack-editor';
import { ListingGateEditor } from '@/features/locations/listing-gate-editor';
import { StockEditor } from './connected-stock-dialog';
import { PriceEditDialog } from './price-edit-dialog';
import {
  ListingEditorState,
  type ListingSectionState,
} from './listing-editor-state';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

const sections = ['Stock', 'Price', 'Packing', 'Pickup', 'Product'] as const;
export function EditListingDialog(props: {
  product: ProductListing;
  onListingUpdated: () => void;
  trigger?: ReactNode;
}) {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ManagementWorkspace
      key={`${status}:${user?.id ?? ''}:${activeBusinessId}:${props.product.id}`}
      {...props}
    />
  );
}
function ManagementWorkspace({
  product,
  onListingUpdated,
  trigger,
}: {
  product: ProductListing;
  onListingUpdated: () => void;
  trigger?: ReactNode;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const { user } = useAuth();
  const { activeBusinessId, currentUser } = useWorkspace();
  const [open, setOpen] = useState(false),
    [section, setSection] = useState<string>('Stock'),
    [visited, setVisited] = useState<string[]>(['Stock']),
    [discard, setDiscard] = useState(false),
    [states, setStates] = useState<Record<string, ListingSectionState>>({});
  const report = useCallback(
    (name: string, next: ListingSectionState) =>
      setStates((previous) => {
        if (
          previous[name]?.dirty === next.dirty &&
          previous[name]?.busy === next.busy
        )
          return previous;
        return { ...previous, [name]: next };
      }),
    [],
  );
  const dirty = Object.values(states).some((s) => s.dirty),
    busy = Object.values(states).some((s) => s.busy);
  const allowance = useQuery({
    queryKey: vendorQueryKeys.priceEditAllowance(
      user?.id ?? '',
      activeBusinessId,
    ),
    queryFn: () => listingService.getPriceEditAllowance(activeBusinessId),
    enabled:
      open &&
      !!user?.id &&
      visited.includes('Price') &&
      activeBusinessId === product.sellerId,
    retry: false,
  });
  const saved = () => {
    onListingUpdated();
    void allowance.refetch();
  };
  const close = (next: boolean) => {
    if (busy) return;
    if (!next && dirty) {
      setDiscard(true);
      return;
    }
    setOpen(next);
    if (!next) {
      setVisited(['Stock']);
      setSection('Stock');
      setStates({});
    }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        {trigger || <Button variant="outline">{vt('mfc1d34745a85')}</Button>}
      </DialogTrigger>
      <DialogContent
        aria-describedby="listing-management-description"
        className="max-h-[95dvh] w-[calc(100vw-1rem)] max-w-4xl grid-cols-1 bg-[#F6F9F7] p-4 sm:p-8 [&>*]:min-w-0"
      >
        <DialogHeader>
          <DialogTitle className="pr-8 text-2xl">
            {vt('m5a23444828db')} {product.title}
          </DialogTitle>
          <p
            id="listing-management-description"
            className="text-sm text-muted-foreground"
          >
            {product.sellerBusinessName ||
              currentUser?.companyName ||
              vt('mdd1f005faf3f')}{' '}
            {vt('m552bd49463b4')} {product.unit}
            {vt('m500edef0f49d')}
          </p>
        </DialogHeader>
        {discard && (
          <section
            className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4"
            role="alert"
          >
            <h2 className="font-semibold">{vt('m470e7ee2a579')}</h2>
            <p>{vt('mf18033e2e6a9')}</p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setDiscard(false)}>
                {vt('me76fd2add010')}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDiscard(false);
                  setOpen(false);
                  setVisited(['Stock']);
                  setSection('Stock');
                  setStates({});
                }}
              >
                {vt('me69c44421ef3')}
              </Button>
            </div>
          </section>
        )}
        {activeBusinessId !== product.sellerId ? (
          <p role="alert">{vt('m5ab8e89cd778')}</p>
        ) : (
          <ListingEditorState.Provider value={report}>
            <nav
              aria-label={vt('md9769a92a88a')}
              className="flex flex-wrap gap-2"
            >
              {sections.map((name) => (
                <Button
                  key={name}
                  type="button"
                  variant={section === name ? 'default' : 'outline'}
                  aria-pressed={section === name}
                  onClick={() => {
                    setSection(name);
                    setVisited((v) => (v.includes(name) ? v : [...v, name]));
                  }}
                >
                  {workflowText(name)}
                  {states[name]?.busy
                    ? vt('m1ec657cc8ffc')
                    : states[name]?.dirty
                      ? vt('m599d54baa910')
                      : ''}
                </Button>
              ))}
            </nav>
            {sections.map((name) => (
              <section
                key={name}
                hidden={section !== name}
                aria-label={vt('meed0c60f5f7d', { v0: name })}
                className="space-y-4 rounded-xl border bg-white p-4 sm:p-6"
              >
                <h2 className="text-lg font-semibold">{workflowText(name)}</h2>
                {visited.includes(name) && (
                  <>
                    {name === 'Stock' && (
                      <StockEditor
                        product={product}
                        onListingUpdated={onListingUpdated}
                      />
                    )}
                    {name === 'Price' && (
                      <>
                        {allowance.isFetching && (
                          <p role="status">{vt('m94dca78c7184')}</p>
                        )}
                        {(allowance.isError ||
                          (!allowance.isPending && !allowance.data)) && (
                          <>
                            <p role="alert">{vt('mef61a5e38ea2')}</p>
                            <Button
                              variant="outline"
                              onClick={() => void allowance.refetch()}
                            >
                              {vt('mdf20de724d75')}
                            </Button>
                          </>
                        )}
                        {allowance.data && (
                          <PriceEditDialog
                            embedded
                            product={product}
                            allowance={{
                              ...allowance.data,
                              remainingToday:
                                allowance.isError || allowance.isFetching
                                  ? 0
                                  : allowance.data.remainingToday,
                            }}
                            onPriceUpdated={saved}
                          />
                        )}
                      </>
                    )}
                    {name === 'Packing' && (
                      <>
                        <ListingPackingEditor
                          product={product}
                          onSaved={onListingUpdated}
                        />
                        <details className="rounded-lg border p-4">
                          <summary className="cursor-pointer font-medium">
                            {vt('m60529c411dd2')}
                          </summary>
                          <div className="mt-4">
                            <SalePackEditor
                              product={product}
                              onSaved={onListingUpdated}
                            />
                          </div>
                        </details>
                      </>
                    )}
                    {name === 'Pickup' && (
                      <ListingGateEditor
                        product={product}
                        onSaved={onListingUpdated}
                      />
                    )}
                    {name === 'Product' && (
                      <>
                        <dl className="grid gap-4 text-sm sm:grid-cols-2">
                          {[
                            ['Title', product.title],
                            [
                              'Product type',
                              product.productType || product.commodity,
                            ],
                            ['Category', product.category || 'Not recorded'],
                            ['Sale unit', product.unit],
                            [
                              'Minimum order',
                              `${product.minimumOrderQuantity} ${product.unit}`,
                            ],
                          ].map(([label, value]) => (
                            <div key={label}>
                              <dt className="text-muted-foreground">
                                {workflowText(label)}
                              </dt>
                              <dd className="mt-1 font-medium">{value}</dd>
                            </div>
                          ))}
                        </dl>
                        <p className="text-sm text-muted-foreground">
                          {vt('m6275035cc7d5')}
                        </p>
                      </>
                    )}
                  </>
                )}
              </section>
            ))}
            <p className="text-sm text-muted-foreground">
              {vt('m2c373bb02d7e')}
            </p>
          </ListingEditorState.Provider>
        )}
        <div className="flex justify-end border-t pt-4">
          <Button
            variant="outline"
            onClick={() => close(false)}
            disabled={busy}
          >
            {vt('m11a6767d5674')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

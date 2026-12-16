'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Boxes, Eye } from 'lucide-react';
import type { ProductListing } from '@/types/product';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { PriceEditDialog } from './price-edit-dialog';
import { EditListingDialog } from './edit-listing-dialog';
import { ConnectedStockDialog } from './connected-stock-dialog';
import { ListingPackingEditor } from '@/features/packing/listing-packing-editor';
import { listingService } from '@/services';
import {
  packingSummary,
  publication,
  publicationLabel,
  stockLabel,
} from '../listing-view';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface ListingTableProps {
  listings: ProductListing[];
  allowance?: { usedToday: number; remainingToday: number; limit: number };
  onRefresh: () => void | Promise<void>;
  onCreateNewClick?: () => void;
  onClearFilters?: () => void;
  inventoryEmpty?: boolean;
  canManage?: boolean;
  canPublish?: boolean;
  publishBlocker?: string;
}
type Feedback = {
  busy?: 'publish' | 'refresh';
  message?: string;
  failed?: boolean;
  needsRefresh?: boolean;
};
export function ListingTable({
  listings,
  allowance,
  onRefresh,
  onCreateNewClick,
  onClearFilters,
  inventoryEmpty = true,
  canManage = false,
  canPublish = false,
  publishBlocker,
}: ListingTableProps) {
  const vt = useWorkflowMessages();

  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const locks = useRef(new Set<string>()),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const publish = async (product: ProductListing) => {
    if (
      locks.current.has(product.id) ||
      !canPublish ||
      !canManage ||
      feedback[product.id]?.needsRefresh
    )
      return;
    locks.current.add(product.id);
    setFeedback((current) => ({
      ...current,
      [product.id]: { busy: 'publish' },
    }));
    try {
      const confirmed = await listingService.publishListing(product.id);
      if (
        confirmed.id !== product.id ||
        confirmed.sellerId !== product.sellerId ||
        publication(confirmed) !== 'PUBLISHED'
      )
        throw Error(
          'Publication outcome could not be confirmed. Refresh this listing before retrying.',
        );
      if (!alive.current) return;
      await onRefresh();
      if (alive.current)
        setFeedback((current) => ({
          ...current,
          [product.id]: { message: 'Listing published.' },
        }));
    } catch (error) {
      if (alive.current)
        setFeedback((current) => ({
          ...current,
          [product.id]: {
            message:
              error instanceof Error
                ? error.message
                : 'Publication could not be confirmed.',
            failed: true,
            needsRefresh: true,
          },
        }));
    } finally {
      locks.current.delete(product.id);
    }
  };
  const refresh = async (product: ProductListing) => {
    if (locks.current.has(product.id)) return;
    locks.current.add(product.id);
    setFeedback((current) => ({
      ...current,
      [product.id]: { ...current[product.id], busy: 'refresh' },
    }));
    try {
      await onRefresh();
      if (alive.current)
        setFeedback((current) => ({
          ...current,
          [product.id]: {
            message:
              'Inventory refreshed. Review the current listing before retrying.',
          },
        }));
    } catch (error) {
      if (alive.current)
        setFeedback((current) => ({
          ...current,
          [product.id]: {
            message: error instanceof Error ? error.message : 'Refresh failed.',
            failed: true,
            needsRefresh: true,
          },
        }));
    } finally {
      locks.current.delete(product.id);
    }
  };
  if (!listings.length)
    return (
      <section className="space-y-3 rounded-2xl border border-dashed bg-card p-8 text-center">
        <Boxes aria-hidden="true" className="mx-auto h-8 w-8 text-primary" />
        <h2 className="text-xl font-semibold">
          {inventoryEmpty ? vt('m51c8f370595c') : vt('m769440d93faf')}
        </h2>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          {inventoryEmpty ? vt('m4519ff45968c') : vt('m4390b777f3d5')}
        </p>
        {inventoryEmpty ? (
          onCreateNewClick && (
            <Button className="min-h-11" onClick={onCreateNewClick}>
              {vt('m308ff022377e')}
            </Button>
          )
        ) : (
          <Button
            className="min-h-11"
            variant="outline"
            onClick={onClearFilters}
          >
            {vt('m7179ea0035fc')}
          </Button>
        )}
      </section>
    );
  const actions = (product: ProductListing) => (
    <ListingActions
      key={product.id}
      product={product}
      allowance={allowance}
      canManage={
        canManage &&
        publication(product) !== 'ARCHIVED' &&
        !feedback[product.id]?.busy
      }
      canPublish={canPublish}
      publishBlocker={publishBlocker}
      feedback={feedback[product.id]}
      onRefresh={onRefresh}
      onPublish={() => void publish(product)}
      onReconcile={() => void refresh(product)}
    />
  );
  return (
    <section aria-label={vt('m5ec2a2dcc2af')} className="space-y-3">
      <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="font-sans text-sm font-semibold normal-case">
                {vt('mff4a932afc0a')}
              </TableHead>
              <TableHead className="font-sans text-sm font-semibold normal-case">
                {vt('m12f67f8539c4')}
              </TableHead>
              <TableHead className="font-sans text-sm font-semibold normal-case">
                {vt('mdf6e58d218f3')}
              </TableHead>
              <TableHead className="font-sans text-sm font-semibold normal-case">
                {vt('m1d4df8b0d709')}
              </TableHead>
              <TableHead className="font-sans text-sm font-semibold normal-case">
                {vt('m5a23444828db')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listings.map((product) => (
              <TableRow key={product.id}>
                <TableCell className="max-w-60 py-5 align-top">
                  <ProductIdentity product={product} />
                </TableCell>
                <TableCell className="py-5 align-top">
                  <Stock product={product} />
                </TableCell>
                <TableCell className="py-5 align-top">
                  <Price product={product} />
                </TableCell>
                <TableCell className="max-w-64 py-5 align-top">
                  <Declaration
                    product={product}
                    canManage={canManage && !feedback[product.id]?.busy}
                    onRefresh={onRefresh}
                  />
                </TableCell>
                <TableCell className="max-w-60 min-w-48 py-5 align-top">
                  {actions(product)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="space-y-4 lg:hidden">
        {listings.map((product) => (
          <article
            key={product.id}
            className="min-w-0 space-y-4 rounded-2xl border bg-card p-5 shadow-sm"
          >
            <ProductIdentity product={product} />
            <div className="grid grid-cols-2 gap-4 rounded-xl bg-muted/30 p-4">
              <Price product={product} />
              <Stock product={product} />
            </div>
            <Declaration
              product={product}
              canManage={canManage && !feedback[product.id]?.busy}
              onRefresh={onRefresh}
            />
            {actions(product)}
          </article>
        ))}
      </div>
      <details className="text-xs text-muted-foreground">
        <summary className="min-h-11 cursor-pointer py-3">
          {vt('m314a7cd88519')}
        </summary>
        <p className="text-xs text-muted-foreground">{vt('m26ba076cd700')}</p>
      </details>
    </section>
  );
}
function ProductIdentity({ product }: { product: ProductListing }) {
  const vt = useWorkflowMessages();

  return (
    <div className="min-w-0 space-y-2">
      <h3 className="font-semibold break-words">{product.title}</h3>
      {product.commodity && product.commodity !== product.title && (
        <p className="text-sm text-muted-foreground">{product.commodity}</p>
      )}
      <p className="text-sm break-words text-muted-foreground">
        {product.originLocation || vt('m7cdf68630d86')}
      </p>
    </div>
  );
}
function Stock({ product }: { product: ProductListing }) {
  const workflowText = useWorkflowPresentation();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">{workflowText(stockLabel(product))}</p>
      <p>
        <span className="text-muted-foreground">
          {product.supplyMode === 'ON_DEMAND'
            ? vt('ma5db4071f7d7')
            : vt('me674447337e8')}
          :{' '}
        </span>
        {Number.isFinite(product.availableQuantity)
          ? `${product.availableQuantity.toLocaleString(workflowLocale)} ${product.unit}`
          : vt('mca1844969742')}
      </p>
      <p>
        <span className="text-muted-foreground">{vt('mcd7386f89b90')} </span>
        {Number.isFinite(product.minimumOrderQuantity)
          ? `${product.minimumOrderQuantity.toLocaleString(workflowLocale)} ${product.unit}`
          : vt('mca1844969742')}
      </p>
    </div>
  );
}
function Price({ product }: { product: ProductListing }) {
  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const benchmark = product.marketBenchmark;
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{vt('m40005aa18a39')}</p>
      <p className="text-base font-semibold">
        {Number.isFinite(product.sellerAskingPricePerUnit)
          ? `₹${product.sellerAskingPricePerUnit.toLocaleString(workflowLocale)} / ${product.unit}`
          : vt('m6a9e657bba78')}
      </p>
      {benchmark && (
        <details className="text-xs text-muted-foreground">
          <summary className="min-h-11 cursor-pointer py-2">
            {vt('m27cac592f97e')}
          </summary>
          <p>
            {benchmark.source} · ₹
            {benchmark.pricePerUnit.toLocaleString(workflowLocale)} /{' '}
            {benchmark.unit}
          </p>
          <p>
            {benchmark.marketLocation} · {benchmark.date}
          </p>
          <p>
            {benchmark.isSeeded ? vt('m2f2a20516e28') : ''}
            {vt('m3afb54f9f5b5')}
          </p>
        </details>
      )}
    </div>
  );
}
function Declaration({
  product,
  canManage,
  onRefresh,
}: {
  product: ProductListing;
  canManage: boolean;
  onRefresh: ListingTableProps['onRefresh'];
}) {
  const workflowText = useWorkflowPresentation();
  const packing = packingSummary(product);
  return (
    <div className="space-y-3">
      <span className="inline-flex rounded-full border bg-muted/40 px-2.5 py-1 text-xs font-medium">
        {workflowText(publicationLabel(product))}
      </span>
      <div className="space-y-1 text-sm">
        <p
          className={
            packing.needsReview ? 'font-medium text-amber-800' : 'font-medium'
          }
        >
          {workflowText(packing.label)}
        </p>
        <p className="text-xs break-words text-muted-foreground">
          {workflowText(packing.detail)}
        </p>
      </div>
      <PackingReview
        product={product}
        disabled={!canManage}
        onRefresh={onRefresh}
      />
    </div>
  );
}
function ListingActions({
  product,
  allowance,
  canManage,
  canPublish,
  publishBlocker,
  feedback,
  onRefresh,
  onPublish,
  onReconcile,
}: {
  product: ProductListing;
  allowance?: ListingTableProps['allowance'];
  canManage: boolean;
  canPublish: boolean;
  publishBlocker?: string;
  feedback?: Feedback;
  onRefresh: ListingTableProps['onRefresh'];
  onPublish: () => void;
  onReconcile: () => void;
}) {
  const vt = useWorkflowMessages();

  const stockBlocked =
    product.supplyMode !== 'ON_DEMAND' &&
    (!Number.isFinite(product.availableQuantity) ||
      !Number.isFinite(product.minimumOrderQuantity) ||
      product.availableQuantity < product.minimumOrderQuantity);
  const canPrice = canManage && !!allowance && allowance.remainingToday > 0;
  const disabledReason =
    publishBlocker || (stockBlocked ? vt('m061fef8eb800') : undefined);
  return (
    <div className="space-y-3">
      {['DRAFT', 'PAUSED'].includes(publication(product)) && (
        <div>
          <Button
            className="min-h-11 w-full"
            disabled={
              !canPublish ||
              !canManage ||
              stockBlocked ||
              !!feedback?.needsRefresh ||
              !!feedback?.busy
            }
            onClick={onPublish}
          >
            {feedback?.busy === 'publish'
              ? vt('m582e0f1abad4')
              : vt('m9e7ea3f847f1')}
          </Button>
          {disabledReason && (
            <p className="mt-2 text-xs text-muted-foreground">
              {disabledReason}
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <EditListingDialog
          product={product}
          onListingUpdated={() => {
            void Promise.resolve(onRefresh()).catch(() => {});
          }}
          trigger={
            <Button
              className="min-h-11"
              variant="outline"
              disabled={!canManage}
            >
              {vt('m5ff00cd201d3')}
            </Button>
          }
        />
        <Button asChild className="min-h-11" variant="ghost">
          <Link
            href={`/catalogue/${product.id}`}
            aria-label={vt('m4638de00fc23', { v0: product.title })}
          >
            <Eye aria-hidden="true" className="h-4 w-4" />
            <span className="lg:sr-only">{vt('m324b134f57c7')}</span>
          </Link>
        </Button>
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-primary">
          {vt('m1c54a4c70705')}
        </summary>
        <div className="grid gap-2 pt-2">
          <ConnectedStockDialog
            product={product}
            onListingUpdated={() => {
              void Promise.resolve(onRefresh()).catch(() => {});
            }}
            trigger={
              <Button
                className="min-h-11"
                variant="outline"
                disabled={!canManage}
              >
                {vt('m9d8db24f9750')}
              </Button>
            }
          />
          {allowance ? (
            <PriceEditDialog
              product={product}
              allowance={allowance}
              onPriceUpdated={() => {
                void Promise.resolve(onRefresh()).catch(() => {});
              }}
              trigger={
                <Button
                  className="min-h-11"
                  variant="outline"
                  disabled={!canPrice}
                >
                  {vt('m0747fb096b6b')}
                </Button>
              }
            />
          ) : (
            <Button className="min-h-11" variant="outline" disabled>
              {vt('m20fbf5cd1cd3')}
            </Button>
          )}
        </div>
      </details>
      {feedback?.message && (
        <div
          role={feedback.failed ? 'alert' : 'status'}
          className={`rounded-lg border p-3 text-sm ${feedback.failed ? 'border-amber-300 bg-amber-50 text-amber-950' : 'bg-accent/30'}`}
        >
          <p>{feedback.message}</p>
          {feedback.needsRefresh && (
            <>
              <p className="mt-2 text-xs">{vt('mc62a187df1ff')}</p>
              <Button
                className="mt-2 min-h-11"
                variant="outline"
                disabled={!!feedback.busy}
                onClick={onReconcile}
              >
                {feedback.busy === 'refresh'
                  ? vt('m1c0def7be060')
                  : vt('mcadcd57b33c4')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function PackingReview({
  product,
  disabled,
  onRefresh,
}: {
  product: ProductListing;
  disabled: boolean;
  onRefresh: ListingTableProps['onRefresh'];
}) {
  const vt = useWorkflowMessages();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="min-h-11" variant="outline" disabled={disabled}>
          {product.packingProfiles?.length === 0
            ? vt('m6ce677e00a2b')
            : vt('mb8e245f4ae04')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {vt('md07572c1d48f')} {product.title}
          </DialogTitle>
        </DialogHeader>
        <ListingPackingEditor
          product={product}
          onSaved={() => {
            void Promise.resolve(onRefresh()).catch(() => {});
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

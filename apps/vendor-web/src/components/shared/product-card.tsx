'use client';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';
import Link from 'next/link';
import type { ProductListing } from '@/types/product';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { NegotiationModal } from '@/features/catalogue/components/negotiation-modal';
import {
  purchaseBlocker,
  shippingPacking,
} from '@/features/catalogue/catalogue-view';
import { formatInr, formatQuantity } from '@vt/ui/lib/format';

export function EditListingButton({ productId }: { productId: string }) {
  const vt = useWorkflowMessages();

  return (
    <Button asChild className="min-h-11">
      <Link href="/listings">{vt('m5ff00cd201d3')}</Link>
    </Button>
  );
}
export function RequestQuoteButton({
  productId,
  disabled,
  onAddToCart,
}: {
  productId: string;
  disabled?: boolean;
  onAddToCart?: (id: string) => void;
}) {
  const vt = useWorkflowMessages();

  return (
    <Button
      className="min-h-11"
      disabled={disabled || !onAddToCart}
      onClick={() => onAddToCart?.(productId)}
    >
      {vt('m7f3ef591ee2d')}
    </Button>
  );
}
interface ProductCardProps {
  product: ProductListing;
  isHighlighted?: boolean;
  detailsHref?: string;
  fresh?: boolean;
  onAddToCart?: (id: string) => void;
  onViewDetails?: (id: string) => void;
  onNegotiate?: (id: string) => void;
}
export function ProductCard({
  product,
  isHighlighted = false,
  detailsHref = `/catalogue/${product.id}`,
  fresh = true,
  onViewDetails,
}: ProductCardProps) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();
  const workflowLocale = useWorkflowLocale();

  const { activeBusinessId, hasCapability } = useWorkspace();
  const own =
    Boolean(activeBusinessId) && activeBusinessId === product.sellerId;
  const blocker = purchaseBlocker(
    product,
    activeBusinessId,
    hasCapability('BUYER'),
    fresh,
  );
  const packing = shippingPacking(product);
  const demand = product.supplyMode === 'ON_DEMAND';
  const availability =
    product.status === 'draft'
      ? 'Draft'
      : product.status === 'inactive'
        ? 'Unavailable'
        : demand
          ? 'Made to order'
          : product.status === 'out_of_stock' ||
              product.availableQuantity < product.minimumOrderQuantity
            ? 'Out of stock'
            : 'In stock';
  return (
    <Card
      className={`flex min-w-0 flex-col overflow-hidden bg-white ${isHighlighted ? 'ring-2 ring-green-700' : ''}`}
    >
      <CardHeader className="space-y-3 p-5 pb-3 sm:p-5 sm:pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{workflowText(availability)}</Badge>
          {own && <Badge>{vt('m8a0799132a4d')}</Badge>}
        </div>
        <div>
          <p className="mb-1 text-xs text-muted-foreground">
            {product.productType || product.category || vt('m9a74bddbd233')}
          </p>
          <h3 className="text-lg leading-snug font-semibold">
            <Link
              href={detailsHref}
              className="hover:text-primary hover:underline"
            >
              {product.title}
            </Link>
          </h3>
          <p className="mt-2 text-sm break-words text-muted-foreground">
            {product.sellerBusinessName || vt('m065580b69530')}
          </p>
        </div>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
          {product.originLocation || vt('mfafe35aa9525')}
        </p>
      </CardHeader>
      <CardContent className="flex-1 space-y-4 px-5 pt-0 pb-4 sm:px-5 sm:pt-0 sm:pb-4">
        <p>
          <span className="text-2xl font-semibold">
            {formatInr(product.sellerAskingPricePerUnit, workflowLocale)}
          </span>
          <span className="text-sm text-muted-foreground">
            {' '}
            / {product.unit}
          </span>
        </p>
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-[#F0F5F2] p-3 text-sm">
          <div>
            <dt className="text-muted-foreground">{vt('mc33ab96f72d1')}</dt>
            <dd className="mt-1 font-semibold">
              {formatQuantity(product.minimumOrderQuantity, workflowLocale)}{' '}
              {product.unit}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              {demand ? vt('mbf428d3ff5c6') : vt('m8422b62bab9d')}
            </dt>
            <dd className="mt-1 font-semibold">
              {demand
                ? vt('m7be15cd189a3')
                : `${formatQuantity(product.availableQuantity, workflowLocale)} ${product.unit}`}
            </dd>
          </div>
        </dl>
        <div className="border-t pt-3 text-sm">
          <p className="font-medium">{workflowText(packing.title)}</p>
          <p className="mt-1 text-muted-foreground">
            {workflowText(packing.detail)}
          </p>
        </div>
        {blocker && !own && (
          <p className="text-sm text-muted-foreground">
            {workflowText(blocker)}
          </p>
        )}
      </CardContent>
      <CardFooter className="flex flex-col items-stretch gap-2 px-5 pt-0 pb-5 sm:p-5 sm:pt-0">
        {own ? (
          <EditListingButton productId={product.id} />
        ) : onViewDetails ? (
          <Button
            className="min-h-11"
            onClick={() => onViewDetails(product.id)}
          >
            {vt('me9b567b0e19f')}
            <ArrowUpRight className="ml-2 h-4 w-4" />
          </Button>
        ) : (
          <Button asChild className="min-h-11">
            <Link href={detailsHref}>
              {blocker ? vt('m9d24337a3472') : vt('me9b567b0e19f')}
              <ArrowUpRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        )}
        {!own && (
          <NegotiationModal
            product={product}
            initialQuantity={product.minimumOrderQuantity}
            trigger={
              <Button
                variant="outline"
                className="min-h-11"
                disabled={Boolean(blocker)}
              >
                {vt('m0a966bff5c2f')}
              </Button>
            }
          />
        )}
      </CardFooter>
    </Card>
  );
}

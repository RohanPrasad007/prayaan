'use client';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { MapPin, Minus, Plus, Trash2 } from 'lucide-react';
import type { CartItem, SupplierCartGroup } from '@/types/cart';
import { Button } from '@/components/ui/button';
import { SaleUnitDetails } from '@/features/wholesale/sale-unit-details';

export const cartMoney = (amount: number) =>
  Number.isFinite(amount)
    ? amount.toLocaleString('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : 'Unavailable';

interface Props {
  group: SupplierCartGroup;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onDirtyChange?: (id: string, dirty: boolean) => void;
  updatingItemId?: string | null;
  disabled?: boolean;
  ownSeller?: boolean;
  actionError?: string;
  errorItemId?: string;
}
export function SupplierConsignmentGroup({ group, ...props }: Props) {
  const vt = useWorkflowMessages();
  return (
    <section
      aria-label={vt('m941bc292b0c4', { v0: group.sellerBusinessName })}
      className="overflow-hidden rounded-xl border border-[#D7E4DC] bg-white shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D7E4DC] bg-[#F0F5F2] p-4 sm:p-5">
        <div className="min-w-0">
          <p className="text-xs text-[#526A5B]">
            {vt('m260b3a4f8da4')} {group.items.length}{' '}
            {group.items.length === 1
              ? vt('m4a33eacd5fa6')
              : vt('m5f3c4f8580d3')}
          </p>
          <h3 className="mt-1 text-lg font-semibold break-words text-[#112218]">
            {group.sellerBusinessName}
          </h3>
          <p className="mt-1 flex items-start gap-1 text-sm text-[#526A5B]">
            <MapPin aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            {group.originLocation || vt('mfafe35aa9525')}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526A5B]">{vt('m735935e2a82e')}</p>
          <p className="text-lg font-semibold text-[#104426] tabular-nums">
            {cartMoney(group.supplierGoodsSubtotal)}
          </p>
        </div>
      </header>
      <div className="divide-y divide-[#D7E4DC]">
        {group.items.map((item) => (
          <QuantityRow key={item.id} item={item} {...props} />
        ))}
      </div>
    </section>
  );
}
function QuantityRow({
  item,
  onUpdateQuantity,
  onRemoveItem,
  onDirtyChange,
  updatingItemId,
  disabled,
  ownSeller,
  actionError,
  errorItemId,
}: Omit<Props, 'group'> & { item: CartItem }) {
  const vt = useWorkflowMessages();
  const id = useId();
  const confirmed = String(item.quantity);
  const [draft, setDraft] = useState(confirmed);
  useEffect(() => {
    setDraft(confirmed);
  }, [confirmed]);
  const dirty = draft !== confirmed;
  useEffect(() => {
    onDirtyChange?.(item.id, dirty);
  }, [dirty, item.id, onDirtyChange]);
  const value = Number(draft);
  const error =
    !/^\d+(\.\d{1,4})?$/.test(draft) || !Number.isFinite(value) || value <= 0
      ? 'Enter a positive quantity, with up to 4 decimal places.'
      : value < item.minimumOrderQuantity
        ? `Minimum order: ${item.minimumOrderQuantity} ${item.unit}.`
        : item.supplyMode !== 'ON_DEMAND' && value > item.availableQuantity
          ? `Available stock: ${item.availableQuantity} ${item.unit}.`
          : '';
  const busy = disabled || updatingItemId === item.id;
  const issue = ownSeller
    ? 'This item belongs to your selected business. Remove it or switch Buyer business.'
    : item.validationIssue?.message;
  return (
    <article className="space-y-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/catalogue/${item.listingId}`}
            className="text-base font-semibold break-words text-[#112218] underline-offset-4 hover:underline"
          >
            {item.title}
          </Link>
          <p className="mt-1 text-sm text-[#526A5B]">
            {cartMoney(item.unitPrice)} {vt('mb427c3dec904')} {item.unit}{' '}
            {vt('m832ead945701')} {item.minimumOrderQuantity} {item.unit}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs text-[#526A5B]">{vt('m7ab537a02125')}</p>
          <p className="font-semibold tabular-nums">
            {cartMoney(item.lineSubtotal)}
          </p>
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor={id} className="block text-sm font-medium">
          {vt('m08a3be84c286')}
          {item.unit})
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-[#D7E4DC]">
            <Button
              type="button"
              variant="ghost"
              className="h-11 w-11 p-0"
              aria-label={vt('m59d92098d28e', { v0: item.title })}
              disabled={
                busy ||
                !Number.isFinite(value) ||
                value - 1 < item.minimumOrderQuantity
              }
              onClick={() => setDraft(String(Number((value - 1).toFixed(4))))}
            >
              <Minus aria-hidden className="h-4 w-4" />
            </Button>
            <input
              id={id}
              type="text"
              inputMode="decimal"
              value={draft}
              disabled={busy}
              aria-invalid={Boolean(error)}
              aria-describedby={`${id}-help ${issue ? `${id}-issue` : ''}`}
              onChange={(event) => setDraft(event.target.value)}
              className="h-11 w-24 min-w-0 border-x border-[#D7E4DC] bg-white text-center text-base tabular-nums focus:outline-2 focus:outline-[#165B33]"
            />
            <Button
              type="button"
              variant="ghost"
              className="h-11 w-11 p-0"
              aria-label={vt('m408d561f24b1', { v0: item.title })}
              disabled={
                busy ||
                !Number.isFinite(value) ||
                (item.supplyMode !== 'ON_DEMAND' &&
                  value + 1 > item.availableQuantity)
              }
              onClick={() => setDraft(String(Number((value + 1).toFixed(4))))}
            >
              <Plus aria-hidden className="h-4 w-4" />
            </Button>
          </div>
          {dirty && (
            <>
              <Button
                type="button"
                className="h-11"
                disabled={
                  busy ||
                  Boolean(error) ||
                  ownSeller ||
                  ['out_of_stock', 'listing_removed'].includes(
                    item.validationIssue?.type ?? '',
                  )
                }
                onClick={() => onUpdateQuantity(item.id, value)}
              >
                {updatingItemId === item.id
                  ? vt('m23e39291d613')
                  : vt('m74d6014fe336')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                disabled={busy}
                onClick={() => setDraft(confirmed)}
              >
                {vt('meb33b97983e7')}{' '}
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            className="ml-auto h-11 text-[#526A5B] hover:text-red-700"
            disabled={busy}
            aria-label={vt('m86790c6d4f11', { v0: item.title })}
            onClick={() => onRemoveItem(item.id)}
          >
            <Trash2 aria-hidden className="mr-1 h-4 w-4" />
            {vt('mc3812fc4acb8')}{' '}
          </Button>
        </div>
        <p
          id={`${id}-help`}
          role={dirty && error ? 'alert' : undefined}
          className={`text-xs ${dirty && error ? 'text-red-700' : 'text-[#526A5B]'}`}
        >
          {dirty && error
            ? error
            : dirty
              ? vt('m77ded24f59a5')
              : item.supplyMode === 'ON_DEMAND'
                ? vt('mae5a7d06bd16')
                : vt('m20027d8f64b3', {
                    v0: item.availableQuantity,
                    v1: item.unit,
                  })}
        </p>
        {actionError && errorItemId === item.id && (
          <p role="alert" className="text-sm text-red-700">
            {actionError}
            {dirty ? vt('m7fca7b8e4966') : vt('mc18cc2adf399')}
          </p>
        )}
        {issue && (
          <p
            id={`${id}-issue`}
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          >
            {issue}
          </p>
        )}
      </div>
      <details className="text-xs text-[#526A5B]">
        <summary className="cursor-pointer py-1">
          {vt('m450dab067f4e')}{' '}
        </summary>
        <div className="pt-2">
          <SaleUnitDetails
            unit={item.unit}
            unitsPerPack={item.unitsPerPack}
            quantity={item.quantityText ?? item.quantity}
          />
        </div>
      </details>
    </article>
  );
}

'use client';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

import Link from 'next/link';
import type { CartState } from '@/types/cart';
import { Button } from '@/components/ui/button';
import { cartMoney } from './supplier-consignment-group';

interface Props {
  cart: CartState;
  hasIssues?: boolean;
  onClearCart?: () => void;
  checkoutHref?: string;
  blocker?: string;
  disabled?: boolean;
}
export function CartOrderSummary({
  cart,
  hasIssues = false,
  onClearCart,
  checkoutHref = '/checkout',
  blocker,
  disabled = false,
}: Props) {
  const vt = useWorkflowMessages();
  const blocked = hasIssues || disabled || cart.itemCount === 0;
  return (
    <aside
      aria-label={vt('md25093abcefa')}
      className="space-y-4 rounded-xl border border-[#D7E4DC] bg-white p-5 shadow-sm lg:sticky lg:top-24"
    >
      <h2 className="text-lg font-semibold text-[#112218]">
        {vt('ma1253aa36bab')}
      </h2>
      <p className="text-sm text-[#526A5B]">
        {cart.itemCount}{' '}
        {cart.itemCount === 1 ? vt('m4a33eacd5fa6') : vt('m5f3c4f8580d3')} ·{' '}
        {cart.supplierGroups.length}{' '}
        {cart.supplierGroups.length === 1
          ? vt('m01498fa31d5a')
          : vt('m0f931497b815')}
      </p>
      <div className="border-y border-[#D7E4DC] py-4">
        <p className="text-sm text-[#526A5B]">{vt('m735935e2a82e')}</p>
        <p className="mt-1 text-3xl font-semibold text-[#104426] tabular-nums">
          {cartMoney(cart.totalGoodsAmount)}
        </p>
        <p className="mt-2 text-xs text-[#526A5B]">{vt('mb31e6e3417bd')} </p>
      </div>
      {blocked && (
        <p
          role="status"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
        >
          {blocker || vt('m9609646bb8fc')}
        </p>
      )}
      {blocked ? (
        <Button disabled className="h-11 w-full">
          {vt('m151b89a2c954')}{' '}
        </Button>
      ) : (
        <Button asChild className="h-11 w-full">
          <Link href={checkoutHref}>{vt('m151b89a2c954')}</Link>
        </Button>
      )}
      <Button asChild variant="outline" className="h-11 w-full">
        <Link href="/catalogue">{vt('m264a224fd18a')}</Link>
      </Button>
      {onClearCart && (
        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          className="min-h-11 w-full whitespace-normal text-[#526A5B]"
          onClick={onClearCart}
        >
          {vt('mc01a11968643')}{' '}
        </Button>
      )}
    </aside>
  );
}

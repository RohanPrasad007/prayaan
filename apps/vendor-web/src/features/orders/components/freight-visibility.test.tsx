import { expect, it } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { orderApiService } from '@/services/api/order-api.service';
import { OrderFinancials } from './order-financials';
import { OrderSummaryDialog } from './order-summary-dialog';
import { freightLabel, acceptedLandedTotal } from '../freight-view';
const buyer = '550e8400-e29b-41d4-a716-446655440001',
  seller = '550e8400-e29b-41d4-a716-446655440002';
function order(state = 'UNKNOWN', amount: string | null = null) {
  return orderApiService.adaptBackendOrder({
    id: '550e8400-e29b-41d4-a716-446655440003',
    buyer_business_id: buyer,
    financialScope: 'BUYER_ORDER',
    status: 'CONFIRMED',
    goods_subtotal_minor: '10000',
    charges_minor: '0',
    total_minor: '10000',
    freight_total_minor: '0',
    freightView: { state, amountMinor: amount },
    landedTotalMinor: state === 'ACCEPTED' ? '10000' : null,
    consignments: [
      {
        id: '550e8400-e29b-41d4-a716-446655440004',
        seller_business_id: seller,
        status: 'READY',
        goods_subtotal_minor: '10000',
        freight_total_minor: '0',
        total_minor: '10000',
        freightView: {
          state,
          amountMinor: amount,
          estimateId: amount !== null ? 'quote' : null,
        },
      },
    ],
  });
}
it.each(['UNKNOWN', 'ESTIMATED', 'ACCEPTED'] as const)(
  'labels %s distinctly in detail and printable summary, including known zero',
  (state) => {
    const data = order(state, state === 'UNKNOWN' ? null : '0');
    render(
      <>
        <OrderFinancials order={data} businessId={buyer} />
        <OrderSummaryDialog order={data} businessId={buyer} />
      </>,
    );
    const label =
      state === 'UNKNOWN'
        ? /Freight unknown/
        : state === 'ESTIMATED'
          ? /Estimated freight:.*0.00/
          : /Accepted freight:.*0.00/;
    expect(screen.getByText(label)).toBeVisible();
    const total = screen.getByText('Accepted landed total:').parentElement;
    expect(total).toHaveTextContent(
      state === 'ACCEPTED' ? '\u20b9100' : 'Unavailable',
    );
    expect(
      screen.getByText('Recorded order total (historical):'),
    ).not.toBeVisible();
    fireEvent.click(screen.getByText('Historical total & demo schedule'));
    expect(
      screen.getByText('Recorded order total (historical):'),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Order summary' }));
    expect(within(screen.getByRole('dialog')).getByText(label)).toBeVisible();
  },
);
it('hides buyer-private freight on business change and never displays a misleading zero for the seller', () => {
  const data = order('ACCEPTED', '0');
  const v = render(<OrderFinancials order={data} businessId={buyer} />);
  expect(screen.getByText(/Accepted freight/)).toBeVisible();
  v.rerender(<OrderFinancials order={data} businessId={seller} />);
  expect(screen.getByText('Freight withheld — buyer-only')).toBeVisible();
  expect(
    screen.queryByText(
      /Accepted freight|Accepted landed total|Recorded order total/,
    ),
  ).not.toBeInTheDocument();
});
it('retires an accepted landed total on refreshed estimated freight and keeps history separate', () => {
  const v = render(
    <OrderFinancials order={order('ACCEPTED', '0')} businessId={buyer} />,
  );
  v.rerender(
    <OrderFinancials order={order('ESTIMATED', '5000')} businessId={buyer} />,
  );
  expect(screen.getByText(/Estimated freight:.*50.00/)).toBeVisible();
  expect(
    screen.getByText('Accepted landed total:').parentElement,
  ).toHaveTextContent('Unavailable');
});
it('uses the shared landed-cost reconciliation for accepted zero, mixed/unknown components and mismatched historical totals', () => {
  const base = {
    goods: '10000',
    charges: '0',
    freight: '0',
    total: '10000',
    components: [{ state: 'ACCEPTED', amountMinor: '0' }],
  };
  expect(acceptedLandedTotal(base)).toBe('10000');
  expect(
    acceptedLandedTotal({
      ...base,
      components: [{ state: 'ESTIMATED', amountMinor: '0' }],
    }),
  ).toBeNull();
  expect(acceptedLandedTotal({ ...base, total: '10001' })).toBeNull();
  expect(acceptedLandedTotal({ ...base, components: [] })).toBeNull();
  expect(freightLabel({ state: 'ACCEPTED', amountMinor: null })).toContain(
    'Freight unknown',
  );
});

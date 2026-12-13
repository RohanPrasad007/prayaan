import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { AggregateOrder } from '@/types/order';
import { OrderFinancials } from './order-financials';
import { OrderCard } from './order-card';
import { OrderSummaryDialog } from './order-summary-dialog';
vi.mock('@/features/wholesale/safe-reorder', () => ({
  SafeReorder: () => null,
}));
const order: AggregateOrder = {
  orderId: '550e8400-e29b-41d4-a716-446655440004',
  orderReference: 'ORD-SCOPE',
  buyerId: 'buyer',
  buyerBusinessName: 'Buyer',
  status: 'delivered',
  aggregateGoodsAmount: 2000,
  aggregateFreightAmount: 100,
  additionalCharges: 0,
  aggregateOrderTotal: 2100,
  advanceAmountRequired: 420,
  remainingBalanceAmount: 1300,
  financialScope: 'BUYER_ORDER',
  paymentSummary: {
    basis: 'SIMULATION_ONLY',
    state: 'AVAILABLE',
    totalMinor: '210000',
    advanceDueMinor: '42000',
    scheduledBalanceMinor: '168000',
    recordedAdvanceMinor: '80000',
    recordedBalanceMinor: null,
    remainingMinor: '130000',
    balanceDueMinor: '130000',
  },
  paymentRecords: [
    {
      id: 'private',
      orderId: '550e8400-e29b-41d4-a716-446655440004',
      currency: 'INR',
      status: 'simulated_success',
      disclaimer: 'DEMO \u2014 NO REAL MONEY MOVED',
      paidAt: '2026-12-12T00:00:00Z',
      purpose: 'order_advance',
      amount: 800,
      method: 'neft',
      transactionReference: 'PRIVATE-WHOLE-ORDER',
    },
  ],
  consignments: [
    {
      consignmentId: 'a',
      supplierId: 'seller-a',
      supplierName: 'Seller A',
      goodsSubtotal: 200,
      allocatedFreight: 0,
      consignmentTotal: 200,
      status: 'delivered',
      items: [],
      originLocation: 'Pune',
      destinationLocation: 'Delhi',
    },
    {
      consignmentId: 'b',
      supplierId: 'seller-b',
      supplierName: 'Seller B',
      goodsSubtotal: 1800,
      allocatedFreight: 0,
      consignmentTotal: 1800,
      status: 'delivered',
      items: [],
      originLocation: 'Pune',
      destinationLocation: 'Delhi',
    },
  ],
  timeline: [],
  createdAt: '2026-12-12T00:00:00Z',
  updatedAt: '2026-12-12T00:00:00Z',
};
it.each(['seller-a', 'seller-b'])(
  'does not expose a buyer receipt or fabricated balance to selected %s',
  (businessId) => {
    render(<OrderFinancials order={order} businessId={businessId} />);
    expect(screen.getByText('Seller goods receivable')).toBeVisible();
    expect(
      screen.getByText(/Seller payment allocation and balance are unavailable/),
    ).toBeVisible();
    expect(screen.queryByText(/PRIVATE-WHOLE-ORDER/)).not.toBeInTheDocument();
    expect(screen.queryByText('Simulation remaining:')).not.toBeInTheDocument();
    expect(
      screen.getByText(businessId === 'seller-a' ? '\u20b9200' : '\u20b91,800'),
    ).toBeVisible();
  },
);
it('shows buyer server simulation readback, not status-inferred settlement or seller allocation', () => {
  render(<OrderFinancials order={order} businessId="buyer" />);
  expect(screen.getByText('Buyer whole-order totals')).toBeVisible();
  expect(screen.getByText('\u20b91,300')).toBeVisible();
  expect(screen.getByText(/PRIVATE-WHOLE-ORDER/)).toBeVisible();
  expect(screen.getByText(/do not establish bank credit/)).toBeVisible();
});
it('makes missing or inconsistent readback unavailable and distinguishes no receipt from zero receipt', () => {
  const v = render(
    <OrderFinancials
      order={{ ...order, paymentSummary: null }}
      businessId="buyer"
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('balance unavailable');
  v.rerender(
    <OrderFinancials
      order={{
        ...order,
        paymentSummary: { ...order.paymentSummary!, state: 'INCONSISTENT' },
      }}
      businessId="buyer"
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    'require reconciliation',
  );
  v.rerender(
    <OrderFinancials
      order={{
        ...order,
        paymentSummary: { ...order.paymentSummary!, recordedAdvanceMinor: '0' },
      }}
      businessId="buyer"
    />,
  );
  expect(
    screen.getByText('Recorded demo advance:').parentElement,
  ).toHaveTextContent('\u20b90');
  expect(
    screen.getByText('Demo Balance Recorded:').parentElement,
  ).toHaveTextContent('No receipt');
});
it('keeps very large minor-unit readback precise when formatting rupees', () => {
  render(
    <OrderFinancials
      order={{
        ...order,
        paymentSummary: {
          ...order.paymentSummary!,
          remainingMinor: '900719925474099301',
        },
      }}
      businessId="buyer"
    />,
  );
  expect(
    screen.getByText('Simulation remaining:').parentElement,
  ).toHaveTextContent('9,00,71,99,25,47,40,993.01');
});
it('uses the same seller projection in card, printable summary and detail component', () => {
  render(<OrderCard order={order} businessId="seller-a" />);
  expect(
    screen.getByText(/Seller payment allocation and balance are unavailable/),
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Order summary' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Seller goods receivable')).toBeVisible();
  expect(within(dialog).getByText('\u20b9200')).toBeVisible();
  expect(
    within(dialog).queryByText(/PRIVATE-WHOLE-ORDER/),
  ).not.toBeInTheDocument();
  expect(
    within(dialog).queryByText('Simulation remaining:'),
  ).not.toBeInTheDocument();
  expect(
    within(dialog).getByRole('button', { name: 'Print summary' }),
  ).toBeEnabled();
});
it('does not display payment or aggregate financial amounts for an unrelated business', () => {
  render(<OrderSummaryDialog order={order} businessId="outsider" />);
  fireEvent.click(screen.getByRole('button', { name: 'Order summary' }));
  expect(screen.getByText('Financial projection unavailable')).toBeVisible();
  expect(screen.queryByText('\u20b92,100')).not.toBeInTheDocument();
  expect(screen.queryByText(/PRIVATE-WHOLE-ORDER/)).not.toBeInTheDocument();
});

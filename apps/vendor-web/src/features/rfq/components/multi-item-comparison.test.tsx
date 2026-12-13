import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { projectRfq } from '../projection';
import { BidComparisonMatrix } from './bid-comparison-matrix';
import { RFQCard } from './rfq-card';
const rfq = projectRfq(
  {
    id: 'rfq',
    buyer_business_id: 'buyer',
    status: 'OPEN',
    response_due_at: '2099-01-01T00:00:00Z',
    created_at: '2026-12-12T00:00:00Z',
    items: [
      { id: 'rice', title: 'Rice', quantity: '2.5', unit_code: 'KG' },
      { id: 'oil', title: 'Oil', quantity: '3', unit_code: 'LITRE' },
    ],
  },
  [
    {
      id: 'quote-a',
      seller_business_id: 'seller',
      seller_business_name: 'Supplier A',
      status: 'SUBMITTED',
      valid_until: '2099-01-01T00:00:00Z',
      created_at: '2026-12-12T00:00:00Z',
      total_minor: '283',
      items: [
        { rfq_item_id: 'rice', quantity: '2.5', unit_price_minor: '101' },
        { rfq_item_id: 'oil', quantity: '3', unit_price_minor: '10' },
      ],
    },
  ],
);
it('displays every unit and line amount and awards only from the buyer controls', () => {
  const award = vi.fn();
  const view = render(
    <BidComparisonMatrix
      rfq={rfq}
      canAward
      onAcceptBid={award}
      onConvertToCart={vi.fn()}
    />,
  );
  expect(screen.getByText('2.5 / 2.5 KG')).toBeInTheDocument();
  expect(screen.getByText('3 / 3 LITRE')).toBeInTheDocument();
  expect(screen.getByText('Commercial total: ₹2.83')).toBeInTheDocument();
  expect(
    screen.getByText('Lowest comparable commercial total'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Accept Quote' }));
  expect(award).toHaveBeenCalledWith('quote-a');
  view.rerender(
    <BidComparisonMatrix
      rfq={rfq}
      canAward={false}
      onAcceptBid={award}
      onConvertToCart={vi.fn()}
    />,
  );
  expect(
    screen.queryByRole('button', { name: 'Accept Quote' }),
  ).not.toBeInTheDocument();
});
it('does not recommend or award expired quotations, and distinguishes partial line totals', () => {
  const partial = {
    ...rfq.bids[0],
    id: 'partial',
    sellerBusinessName: 'Partial Seller',
    isDirectlyComparable: false,
    totalMinor: '182',
    items: [
      { ...rfq.bids[0].items![0], quantity: 1.5, lineTotalMinor: '152' },
      rfq.bids[0].items![1],
    ],
  };
  render(
    <BidComparisonMatrix
      rfq={{
        ...rfq,
        bids: [{ ...rfq.bids[0], validUntil: '2000-01-01T00:00:00Z' }, partial],
      }}
      canAward
      onConvertToCart={vi.fn()}
    />,
  );
  const expired = screen.getByRole('region', {
    name: 'Quotation from Supplier A',
  });
  expect(
    within(expired).getByRole('button', { name: 'Accept Quote' }),
  ).toBeDisabled();
  expect(
    screen.queryByText('Lowest comparable commercial total'),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText(/Partial quantities — compare each item/),
  ).toBeInTheDocument();
});
it('makes multi-item list cards keyboard accessible and shows an item count rather than mixed quantities', () => {
  const select = vi.fn();
  render(<RFQCard rfq={rfq} onSelect={select} />);
  expect(screen.getByText('2 item lines')).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
  expect(select).toHaveBeenCalledWith('rfq');
});

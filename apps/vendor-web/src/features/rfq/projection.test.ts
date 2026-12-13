import { expect, it } from 'vitest';
import { projectRfq } from './projection';
const rfq = {
  id: 'rfq',
  buyer_business_id: 'buyer',
  status: 'OPEN',
  response_due_at: '2099-01-01T00:00:00Z',
  items: [
    {
      id: 'rice',
      title: 'Rice',
      quantity: '2.5000',
      unit_code: 'KG',
      lot_id: 'lot-a',
    },
    {
      id: 'oil',
      title: 'Oil',
      quantity: '3',
      unit_code: 'LITRE',
      lot_id: 'lot-b',
    },
  ],
};
const bid = {
  id: 'bid',
  seller_business_id: 'seller',
  status: 'SUBMITTED',
  valid_until: '2099-01-01T00:00:00Z',
  created_at: '2026-12-12T00:00:00Z',
  total_minor: '283',
  items: [
    {
      rfq_item_id: 'oil',
      quantity: '3',
      unit_price_minor: '10',
      line_total_minor: '30',
    },
    {
      rfq_item_id: 'rice',
      quantity: '2.5',
      unit_price_minor: '101',
      line_total_minor: '253',
    },
  ],
};
it('preserves every mixed-unit request/quote line in requested order and exact totals', () => {
  const result = projectRfq(rfq, [bid]);
  expect(result.items?.map((i) => [i.title, i.quantity, i.unit])).toEqual([
    ['Rice', 2.5, 'KG'],
    ['Oil', 3, 'LITRE'],
  ]);
  expect(result.bids[0]).toMatchObject({
    totalMinor: '283',
    isDirectlyComparable: true,
    items: [
      { rfqItemId: 'rice', lineTotalMinor: '253' },
      { rfqItemId: 'oil', lineTotalMinor: '30' },
    ],
  });
  expect(result.canConvertToOrder).toBe(true);
});
it('marks any partial line incomparable and requires every listing link for conversion', () => {
  const result = projectRfq(
    { ...rfq, items: [rfq.items[0], { ...rfq.items[1], lot_id: null }] },
    [
      {
        ...bid,
        total_minor: '273',
        items: [
          bid.items[1],
          { ...bid.items[0], quantity: '2', line_total_minor: '20' },
        ],
      },
    ],
  );
  expect(result.bids[0].isDirectlyComparable).toBe(false);
  expect(result.canConvertToOrder).toBe(false);
});
it.each([
  { ...bid, items: [bid.items[0]] },
  { ...bid, items: [bid.items[0], bid.items[0]] },
  {
    ...bid,
    items: [{ ...bid.items[0], rfq_item_id: 'foreign' }, bid.items[1]],
  },
  { ...bid, total_minor: '999' },
  {
    ...bid,
    items: [{ ...bid.items[0], line_total_minor: '999' }, bid.items[1]],
  },
])(
  'rejects incomplete, foreign, duplicated or inconsistent quotation readback',
  (value) => {
    expect(() => projectRfq(rfq, [value])).toThrow();
  },
);

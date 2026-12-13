import { expect, it } from 'vitest';
import { requireOfferUnitSnapshot } from '../offer-unit-snapshot.js';
const lots = new Map<string, Record<string, unknown>>([
  ['wheat', { unit_code: 'KG' }],
  ['oil', { unit_code: 'LITRE' }],
]);
it('accepts every snapshotted mixed physical unit and refuses legacy unknown units, duplicate or omitted products', () => {
  const rows = [
    { lotId: 'wheat', unitCode: 'KG' },
    { lotId: 'oil', unitCode: 'LITRE' },
  ];
  expect(() => requireOfferUnitSnapshot({ items: rows }, lots)).not.toThrow();
  for (const items of [
    [rows[0]],
    [rows[0], rows[0]],
    [{ lotId: 'wheat' }, rows[1]],
    null,
  ])
    expect(() => requireOfferUnitSnapshot({ items }, lots)).toThrow(
      'Historical sale units',
    );
});
it('rejects a physical unit changed since proposal rather than substituting the current listing unit', () => {
  expect(() =>
    requireOfferUnitSnapshot(
      {
        items: [
          { lotId: 'wheat', unitCode: 'BOX' },
          { lotId: 'oil', unitCode: 'LITRE' },
        ],
      },
      lots,
    ),
  ).toThrow('sale unit changed');
});

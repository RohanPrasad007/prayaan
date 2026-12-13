import { describe, expect, it } from 'vitest';
import {
  FIXTURE_REFERENCE_DATE,
  generateCatalogueLots,
} from './catalogue-factory';

describe('seeded catalogue fixtures', () => {
  it('repeats exactly for the same seed and varies with another seed', () => {
    expect(generateCatalogueLots(3, 42)).toEqual(generateCatalogueLots(3, 42));
    expect(generateCatalogueLots(3, 42)).not.toEqual(
      generateCatalogueLots(3, 43),
    );
  });

  it('keeps valid published lots and dates relative to the fixed instant', () => {
    const lots = generateCatalogueLots(3);
    const reference = Date.parse(FIXTURE_REFERENCE_DATE);
    expect(lots).toHaveLength(3);
    expect(new Set(lots.map((lot) => lot.id)).size).toBe(3);
    for (const lot of lots) {
      expect(lot.status).toBe('PUBLISHED');
      expect(Number(lot.asking_price_minor)).toBeGreaterThan(0);
      expect(lot.created_at).toBeDefined();
      expect(Date.parse(lot.created_at!)).toBeLessThanOrEqual(reference);
    }
  });
});

import { Faker, base, en, en_IN } from '@faker-js/faker';
import type { VendorCatalogueLot } from '@vt/api-contract';

export const FIXTURE_REFERENCE_DATE = '2026-01-15T00:00:00.000Z';

export function generateCatalogueLots(
  count: number,
  seed = 1202,
): VendorCatalogueLot[] {
  const faker = new Faker({ locale: [en_IN, en, base] });
  faker.seed(seed);
  return Array.from({ length: count }, (_, index) => ({
    id: faker.string.uuid(),
    public_ref: `LOT-GENERATED-${index + 1}`,
    seller_business_id: '00000000-0000-4000-8000-000000000102',
    seller_name: faker.company.name(),
    title: `Wheat sample ${index + 1}`,
    unit_code: 'KG',
    units_per_pack: index % 2 === 0 ? '25.0000' : null,
    asking_price_minor: String(faker.number.int({ min: 1000, max: 5000 })),
    available_qty: faker.number
      .float({ min: 100, max: 2000, fractionDigits: 4 })
      .toFixed(4),
    minimum_order_qty: '50.0000',
    status: 'PUBLISHED' as const,
    version: 1,
    created_at: faker.date
      .recent({ days: 30, refDate: FIXTURE_REFERENCE_DATE })
      .toISOString(),
    origin_location: { city: 'Jaipur' },
  }));
}

import { http, HttpResponse } from 'msw';
import type { VendorCatalogueLot } from '@vt/api-contract';
import { generateCatalogueLots } from '@/test/fixtures/catalogue-factory';

export const catalogueLot: VendorCatalogueLot = {
  id: '00000000-0000-4000-8000-000000000101',
  public_ref: 'LOT-TEST-101',
  seller_business_id: '00000000-0000-4000-8000-000000000102',
  title: 'Controlled Wheat Lot',
  unit_code: 'KG',
  units_per_pack: '25.0000',
  asking_price_minor: '3200',
  available_qty: '1200.0000',
  minimum_order_qty: '50.0000',
  status: 'PUBLISHED',
  version: 1,
  created_at: '2026-01-15T00:00:00.000Z',
  origin_location: { city: 'Jaipur' },
};

export const catalogueHandlers = [
  http.get('*/api/v1/lots', ({ request }) => {
    const url = new URL(request.url);
    if (url.searchParams.get('q') !== 'Wheat') {
      return HttpResponse.json(
        {
          error: {
            code: 'INVALID_QUERY',
            message: 'Expected controlled search',
          },
        },
        { status: 400 },
      );
    }
    return HttpResponse.json({
      data: [catalogueLot, ...generateCatalogueLots(2)],
      page: 1,
      hasMore: false,
    });
  }),
];

import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CheckoutPackingSummary } from './checkout-packing-summary';
afterEach(cleanup);
it('shows server-bound profile versions and physical totals without claiming measured cargo or accepted unit changes', () => {
  render(
    <CheckoutPackingSummary
      preview={
        {
          consignments: [
            {
              sellerBusinessId: 'seller',
              packing: {
                packageCount: 20,
                volumeM3: '2.0000',
                grossWeightKgUpperBound: '1020.000',
              },
              selectedProfiles: [
                {
                  lotId: 'lot',
                  profileId: 'p',
                  profileVersion: 3,
                  quantity: '1000',
                },
              ],
            },
          ],
        } as any
      }
    />,
  );
  expect(
    screen.getByLabelText('Version-bound packing preview'),
  ).toHaveTextContent(
    '20 outer packages · 2.0000 m³ · 1020.000 kg gross allowance',
  );
  expect(screen.getByText(/Listing lot/)).toHaveTextContent(
    'profile p version 3',
  );
  expect(screen.getByText(/Seller-declared planning only/)).toHaveTextContent(
    'KG and BAG cannot be silently substituted',
  );
});

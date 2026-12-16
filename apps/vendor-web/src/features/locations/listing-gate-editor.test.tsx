import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ListingGateEditor } from './listing-gate-editor';
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/api-client', () => ({
  vtFetch: (...args: unknown[]) => mocks.fetch(...args),
}));
vi.mock('./operational-pin', () => ({
  OperationalPin: ({ onAddressChange }: any) => (
    <button
      onClick={() =>
        onAddressChange({
          city: 'Surat',
          address: 'Sachin gate',
          pin: { locationId: 'gate-1', version: 2 },
        })
      }
    >
      Choose saved gate
    </button>
  ),
}));
beforeEach(() => mocks.fetch.mockReset());
const product = {
  id: 'lot-1',
  sellerId: 'business-1',
  originLocation: 'Mumbai',
} as any;
it('shows saved only after the exact listing and selected gate version are confirmed', async () => {
  mocks.fetch.mockResolvedValue({
    data: {
      id: 'lot-1',
      seller_business_id: 'business-1',
      origin_location: { sourceLocationId: 'gate-1', sourceLocationVersion: 2 },
    },
  });
  const onSaved = vi.fn();
  render(<ListingGateEditor product={product} onSaved={onSaved} />);
  fireEvent.click(screen.getByText('Choose saved gate'));
  fireEvent.click(screen.getByText('Save listing pickup gate'));
  expect(
    await screen.findByText(
      'Listing pickup gate saved. Existing booked shipments are unchanged.',
    ),
  ).toBeInTheDocument();
  expect(onSaved).toHaveBeenCalledTimes(1);
});
it('does not claim success for an unrelated or stale response', async () => {
  mocks.fetch.mockResolvedValue({ data: { id: 'another-lot' } });
  const onSaved = vi.fn();
  render(<ListingGateEditor product={product} onSaved={onSaved} />);
  fireEvent.click(screen.getByText('Choose saved gate'));
  fireEvent.click(screen.getByText('Save listing pickup gate'));
  expect(
    await screen.findByText(
      'Pickup update could not be confirmed. Reload this listing before retrying.',
    ),
  ).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
});

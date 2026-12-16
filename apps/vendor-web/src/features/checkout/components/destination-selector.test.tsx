import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DestinationSelector } from './destination-selector';
const api = vi.hoisted(() => ({
  fetch: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock('@/lib/api-client', () => ({
  vtFetch: api.fetch,
  generateIdempotencyKey: () => 'test-key',
}));
vi.mock('@/features/contacts/contacts', () => ({
  DeliveryContactSelector: () => null,
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: 'buyer-a' }),
}));

it('loads the checkout buyer’s saved delivery gate even if the workspace differs', async () => {
  api.fetch.mockResolvedValueOnce({
    data: [
      {
        id: 'delivery',
        business_id: 'checkout-buyer',
        kind: 'DELIVERY_GATE',
        current_version: 2,
        confirmation_status: 'USER_CONFIRMED',
        label: 'Saved Vadodara gate',
        city: 'Vadodara',
        address_line: 'Makarpura entrance',
        latitude: '22.24',
        longitude: '73.18',
      },
    ],
  });
  const changed = vi.fn();
  render(
    <DestinationSelector
      businessId="checkout-buyer"
      destination={{ city: '', address: '' }}
      onDestinationChange={changed}
    />,
  );
  await screen.findByRole('option', { name: /Saved Vadodara gate/ });
  expect(api.fetch).toHaveBeenCalledWith(
    '/api/v1/businesses/checkout-buyer/locations',
    expect.anything(),
  );
  fireEvent.change(screen.getByLabelText('Saved Gates / Warehouses'), {
    target: { value: 'delivery' },
  });
  expect(changed).toHaveBeenLastCalledWith({
    city: 'Vadodara',
    address: 'Makarpura entrance',
    pin: { locationId: 'delivery', version: 2 },
  });
});
it('explains a four-character address and missing city without clearing entered text', () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <DestinationSelector
      destination={{ city: '', address: 'Road' }}
      onDestinationChange={onChange}
    />,
  );
  const address = screen.getByRole('textbox', { name: 'Delivery address' });
  expect(address).toHaveValue('Road');
  expect(
    screen.getByText(/4-character address cannot be booked/),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(/delivery city of at least 2 characters/),
  ).not.toBeInTheDocument();
  fireEvent.change(address, { target: { value: 'Warehouse Road' } });
  expect(onChange).toHaveBeenCalledWith({
    city: '',
    address: 'Warehouse Road',
    pin: undefined,
  });
  rerender(
    <DestinationSelector
      destination={{ city: 'Mumbai', address: 'Warehouse Road' }}
      onDestinationChange={onChange}
    />,
  );
  expect(
    screen.queryByText(/4-character address cannot be booked/),
  ).not.toBeInTheDocument();
});

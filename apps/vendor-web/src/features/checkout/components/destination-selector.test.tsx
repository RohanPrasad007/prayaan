import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DestinationSelector } from './destination-selector';
vi.mock('@/features/contacts/contacts', () => ({
  DeliveryContactSelector: () => null,
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: 'buyer-a' }),
}));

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
    screen.getByText(/delivery city of at least 2 characters/),
  ).toBeInTheDocument();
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

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { CartItem, SupplierCartGroup } from '@/types/cart';
import { SupplierConsignmentGroup } from './supplier-consignment-group';
const item: CartItem = {
  id: 'rice',
  listingId: 'lot',
  sellerId: 'seller',
  sellerBusinessName: 'Rice Mills',
  title: 'Rice',
  commodity: 'Rice',
  originLocation: 'Bhiwandi',
  unit: 'KG',
  unitPrice: 10,
  quantity: 1000,
  minimumOrderQuantity: 100,
  availableQuantity: 2000,
  lineSubtotal: 10000,
};
function group(row = item): SupplierCartGroup {
  return {
    sellerId: row.sellerId,
    sellerBusinessName: row.sellerBusinessName,
    originLocation: row.originLocation,
    items: [row],
    supplierGoodsSubtotal: row.lineSubtotal,
  };
}
it('does not send intermediate keystrokes or delete the item when quantity is cleared', () => {
  const save = vi.fn(),
    remove = vi.fn(),
    dirty = vi.fn();
  render(
    <SupplierConsignmentGroup
      group={group()}
      onUpdateQuantity={save}
      onRemoveItem={remove}
      onDirtyChange={dirty}
    />,
  );
  const input = screen.getByRole('textbox', { name: 'Quantity (KG)' });
  fireEvent.change(input, { target: { value: '' } });
  expect(save).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Save quantity' })).toBeDisabled();
  fireEvent.change(input, { target: { value: '1200' } });
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save quantity' }));
  expect(save).toHaveBeenCalledWith('rice', 1200);
  expect(dirty).toHaveBeenLastCalledWith('rice', true);
});
it('keeps an unsaved draft on same-value server revalidation and permits explicit discard', () => {
  const props = { onUpdateQuantity: vi.fn(), onRemoveItem: vi.fn() };
  const view = render(<SupplierConsignmentGroup group={group()} {...props} />);
  const input = screen.getByRole('textbox', { name: 'Quantity (KG)' });
  fireEvent.change(input, { target: { value: '1200' } });
  view.rerender(
    <SupplierConsignmentGroup group={group({ ...item })} {...props} />,
  );
  expect(input).toHaveValue('1200');
  fireEvent.click(screen.getByRole('button', { name: 'Discard edit' }));
  expect(input).toHaveValue('1000');
});
it('enforces MOQ, available stock and precision beside the draft, without capping on-demand stock', () => {
  const props = { onUpdateQuantity: vi.fn(), onRemoveItem: vi.fn() };
  const view = render(<SupplierConsignmentGroup group={group()} {...props} />);
  const input = screen.getByRole('textbox', { name: 'Quantity (KG)' });
  for (const value of ['99', '2001', '100.12345', '-1', '0']) {
    fireEvent.change(input, { target: { value } });
    expect(
      screen.getByRole('button', { name: 'Save quantity' }),
    ).toBeDisabled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  }
  view.rerender(
    <SupplierConsignmentGroup
      group={group({ ...item, supplyMode: 'ON_DEMAND', availableQuantity: 0 })}
      {...props}
    />,
  );
  fireEvent.change(input, { target: { value: '2001' } });
  expect(screen.getByRole('button', { name: 'Save quantity' })).toBeEnabled();
});
it('disables all item actions during a pending mutation and never removes on quantity typing', () => {
  render(
    <SupplierConsignmentGroup
      group={group()}
      disabled
      onUpdateQuantity={vi.fn()}
      onRemoveItem={vi.fn()}
    />,
  );
  expect(screen.getByRole('textbox')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Remove Rice' })).toBeDisabled();
});
it('resets to confirmed readback after the requested quantity is saved', async () => {
  const dirty = vi.fn();
  const props = {
    onUpdateQuantity: vi.fn(),
    onRemoveItem: vi.fn(),
    onDirtyChange: dirty,
  };
  const view = render(<SupplierConsignmentGroup group={group()} {...props} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '1200' } });
  view.rerender(
    <SupplierConsignmentGroup
      group={group({ ...item, quantity: 1200, lineSubtotal: 12000 })}
      {...props}
    />,
  );
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Save quantity' })).toBeNull(),
  );
  expect(dirty).toHaveBeenLastCalledWith('rice', false);
});
it('puts own-Seller blocker next to quantity and permits removal only', () => {
  render(
    <SupplierConsignmentGroup
      group={group()}
      ownSeller
      onUpdateQuantity={vi.fn()}
      onRemoveItem={vi.fn()}
    />,
  );
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '1200' } });
  expect(screen.getByRole('alert')).toHaveTextContent(
    'belongs to your selected business',
  );
  expect(screen.getByRole('button', { name: 'Save quantity' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Remove Rice' })).toBeEnabled();
});

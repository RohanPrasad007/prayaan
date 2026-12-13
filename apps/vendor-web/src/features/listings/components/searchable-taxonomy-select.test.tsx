import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SearchableSelect } from './searchable-taxonomy-select';

it('searches every option, keeps the highlighted end in view, and does not submit typed or cancelled input', () => {
  const change = vi.fn(),
    scroll = vi.fn();
  const options = Array.from(
    { length: 1509 },
    (_, i) => `Product ${String(i).padStart(4, '0')}`,
  );
  const view = render(
    <SearchableSelect
      placeholder="Product type"
      options={options}
      value="Product 0001"
      onChange={change}
    />,
  );
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  expect(
    screen.getByRole('listbox').querySelectorAll('[role=option]'),
  ).toHaveLength(1509);
  screen.getByText('Product 1508', { exact: true }).scrollIntoView = scroll;
  fireEvent.keyDown(input, { key: 'End' });
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
  expect(screen.getByText('Product 1508', { exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change).toHaveBeenCalledExactlyOnceWith('Product 1508');
  view.rerender(
    <SearchableSelect
      placeholder="Product type"
      options={options}
      value="Product 1508"
      onChange={change}
    />,
  );
  fireEvent.click(input);
  fireEvent.change(input, { target: { value: 'does not exist' } });
  expect(screen.getByRole('status')).toHaveTextContent('No matches');
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(input).toHaveValue('Product 1508');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(change).toHaveBeenCalledOnce();
  fireEvent.click(input);
  fireEvent.change(input, { target: { value: '1400' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(change).toHaveBeenLastCalledWith('Product 1400');
});

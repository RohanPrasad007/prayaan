import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CatalogueFilterContent } from './catalogue-filter-sidebar';
import { ActiveFilterChips } from './active-filter-chips';
import { fullTaxonomy } from '@/test/fixtures/full-taxonomy';

it('searches full category/path/product lists without truncating the last match or selecting it automatically', () => {
  const change = vi.fn();
  render(
    <CatalogueFilterContent
      filters={{
        category: 'Agricultural supplies',
        subcategory: 'Aquaculture',
        commodity: 'Fish feed',
      }}
      categories={[...new Set(fullTaxonomy.map((r) => r.category_name))]}
      subcategories={[
        ...new Set(
          fullTaxonomy
            .filter((r) => r.category_name === 'Agricultural supplies')
            .map((r) => r.subcategory_name),
        ),
      ]}
      commodities={fullTaxonomy.map((r) => r.name)}
      origins={[]}
      units={[]}
      onFilterChange={change}
      onResetFilters={vi.fn()}
      activeFilterCount={3}
    />,
  );
  const category = screen.getByRole('group', { name: 'B2B Main Category' });
  expect(within(category).getAllByRole('button')).toHaveLength(37);
  fireEvent.change(screen.getByLabelText('Search categories'), {
    target: { value: 'agricultural' },
  });
  expect(within(category).getAllByRole('button')).toHaveLength(2);
  expect(
    within(category).getByRole('button', { name: 'Agricultural supplies' }),
  ).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(screen.getByLabelText('Search subcategories'), {
    target: { value: 'AQUACULTURE' },
  });
  const sub = screen.getByRole('group', { name: 'Subcategory' });
  expect(within(sub).getAllByRole('button')).toHaveLength(2);
  const last = fullTaxonomy.at(-1)!.name;
  fireEvent.change(screen.getByLabelText('Search product types'), {
    target: { value: last },
  });
  expect(screen.getByRole('button', { name: last })).toBeVisible();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: last }));
  expect(change).toHaveBeenCalledExactlyOnceWith('commodity', last);
});

it('keeps a zero maximum price and calls the correct hierarchy chip removal', () => {
  const remove = vi.fn();
  render(
    <ActiveFilterChips
      filters={{
        category: 'Agricultural supplies',
        subcategory: 'Aquaculture',
        commodity: 'Fish feed',
        maxPrice: 0,
      }}
      onRemoveFilter={remove}
      onClearAll={vi.fn()}
    />,
  );
  expect(screen.getByText('Price: ₹0 – ₹0')).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove filter Category' }),
  );
  expect(remove).toHaveBeenCalledWith('category');
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useCatalogue } from './use-catalogue';
import { vendorQueryKeys } from '@/features/query/keys';

const catalogueMocks = vi.hoisted(() => ({
  getProducts: vi.fn(),
  getFilterTaxonomy: vi.fn(),
  getUniqueOrigins: vi.fn(),
  getUniqueUnits: vi.fn(),
}));
vi.mock('@/services', () => ({ catalogueService: catalogueMocks }));

function testWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

describe('vendor catalogue query', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    catalogueMocks.getProducts.mockResolvedValue([{ id: 'lot-1' }]);
    catalogueMocks.getFilterTaxonomy.mockResolvedValue({
      categories: [],
      commodities: [],
    });
    catalogueMocks.getUniqueOrigins.mockResolvedValue([]);
    catalogueMocks.getUniqueUnits.mockResolvedValue([]);
  });
  afterEach(() => vi.restoreAllMocks());

  it('keys results by filters and reuses a fresh cached result', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    });
    const wrapper = testWrapper(client);
    const first = renderHook(() => useCatalogue(), { wrapper });
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    expect(first.result.current.totalCount).toBe(1);
    expect(catalogueMocks.getProducts).toHaveBeenCalledTimes(1);
    first.unmount();

    const second = renderHook(() => useCatalogue(), { wrapper });
    expect(second.result.current.totalCount).toBe(1);
    expect(catalogueMocks.getProducts).toHaveBeenCalledTimes(1);
    await client.invalidateQueries({
      queryKey: vendorQueryKeys.catalogueProducts,
    });
    await waitFor(() =>
      expect(catalogueMocks.getProducts).toHaveBeenCalledTimes(2),
    );
    act(() => second.result.current.setFilter('searchQuery', 'Rice'));
    await waitFor(() =>
      expect(catalogueMocks.getProducts).toHaveBeenCalledTimes(3),
    );
    expect(catalogueMocks.getProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ searchQuery: 'Rice' }),
    );
    second.unmount();
    client.clear();
  });

  it('loads categories and commodities from one taxonomy request', async () => {
    catalogueMocks.getFilterTaxonomy.mockResolvedValue({
      categories: ['Grains'],
      commodities: ['Wheat'],
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const result = renderHook(() => useCatalogue(), {
      wrapper: testWrapper(client),
    });
    await waitFor(() =>
      expect(result.result.current.categories).toEqual(['Grains']),
    );
    expect(result.result.current.commodities).toEqual(['Wheat']);
    expect(catalogueMocks.getFilterTaxonomy).toHaveBeenCalledTimes(1);
    result.unmount();
    client.clear();
  });

  it('surfaces API failures without substituting mock success', async () => {
    catalogueMocks.getProducts.mockRejectedValue(
      new Error('Catalogue unavailable'),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const result = renderHook(() => useCatalogue(), {
      wrapper: testWrapper(client),
    });
    await waitFor(() =>
      expect(result.result.current.error).toBe('Catalogue unavailable'),
    );
    expect(result.result.current.allProducts).toEqual([]);
    result.unmount();
    client.clear();
  });

  it('signals reference failures while keeping the product results visible', async () => {
    catalogueMocks.getUniqueUnits.mockRejectedValue(
      new Error('Units unavailable'),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const result = renderHook(() => useCatalogue(), {
      wrapper: testWrapper(client),
    });
    await waitFor(() => expect(result.result.current.metadataError).toBe(true));
    await waitFor(() => expect(result.result.current.totalCount).toBe(1));
    expect(result.result.current.units).toEqual([]);
    result.unmount();
    client.clear();
  });
});

it('cascades full reference paths and clears descendants when chips are removed', async () => {
  catalogueMocks.getUniqueOrigins.mockResolvedValue([]);
  catalogueMocks.getUniqueUnits.mockResolvedValue([]);
  const { fullTaxonomy } = await import('@/test/fixtures/full-taxonomy');
  catalogueMocks.getProducts.mockResolvedValue([]);
  catalogueMocks.getFilterTaxonomy.mockResolvedValue({
    categories: [...new Set(fullTaxonomy.map((r) => r.category_name))],
    subcategories: [
      ...new Map(
        fullTaxonomy.map((r) => [
          r.category_name + ':' + r.subcategory_name,
          { category: r.category_name, name: r.subcategory_name },
        ]),
      ).values(),
    ],
    commodities: [...new Set(fullTaxonomy.map((r) => r.name))],
    commodityPaths: fullTaxonomy.map((r) => ({
      category: r.category_name,
      subcategory: r.subcategory_name,
      name: r.name,
    })),
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = renderHook(() => useCatalogue(), {
    wrapper: testWrapper(client),
  });
  await waitFor(() =>
    expect(result.result.current.categories).toHaveLength(36),
  );
  act(() =>
    result.result.current.setFilter('category', 'Agricultural supplies'),
  );
  expect(result.result.current.subcategories).toContain('Aquaculture');
  act(() => result.result.current.setFilter('subcategory', 'Aquaculture'));
  expect(result.result.current.commodities).toEqual(
    fullTaxonomy
      .filter(
        (r) =>
          r.category_name === 'Agricultural supplies' &&
          r.subcategory_name === 'Aquaculture',
      )
      .map((r) => r.name),
  );
  act(() => result.result.current.setFilter('commodity', 'Fish feed'));
  act(() => result.result.current.setPage(3));
  act(() => result.result.current.removeFilter('subcategory'));
  expect(result.result.current.filters).not.toHaveProperty('subcategory');
  expect(result.result.current.filters).not.toHaveProperty('commodity');
  expect(result.result.current.currentPage).toBe(1);
  act(() => result.result.current.setFilter('subcategory', 'Aquaculture'));
  act(() => result.result.current.setFilter('commodity', 'Fish feed'));
  act(() => result.result.current.removeFilter('category'));
  expect(result.result.current.filters).not.toHaveProperty('category');
  expect(result.result.current.filters).not.toHaveProperty('subcategory');
  expect(result.result.current.filters).not.toHaveProperty('commodity');
  act(() => result.result.current.setFilter('minPrice', 0));
  act(() => result.result.current.setFilter('maxPrice', 100));
  act(() => result.result.current.removeFilter('minPrice'));
  expect(result.result.current.filters).not.toHaveProperty('minPrice');
  expect(result.result.current.filters).not.toHaveProperty('maxPrice');
  result.unmount();
  client.clear();
});

it('restores a requested page, clamps it after results change and resets it on sort', async () => {
  const rows = Array.from({ length: 14 }, (_, index) => ({
    id: String(index),
    unit: 'KG',
    originLocation: 'Mumbai',
    availableQuantity: 100,
    minimumOrderQuantity: 10,
    sellerAskingPricePerUnit: index + 1,
    createdAt: '2026-12-14',
  }));
  catalogueMocks.getProducts.mockResolvedValue(rows);
  catalogueMocks.getFilterTaxonomy.mockResolvedValue({
    categories: [],
    commodities: [],
  });
  catalogueMocks.getUniqueOrigins.mockResolvedValue([]);
  catalogueMocks.getUniqueUnits.mockResolvedValue([]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = renderHook(() => useCatalogue({ initialPage: 3 }), {
    wrapper: testWrapper(client),
  });
  await waitFor(() => expect(result.result.current.loading).toBe(false));
  expect(result.result.current.currentPage).toBe(3);
  expect(result.result.current.products).toHaveLength(2);
  act(() => result.result.current.setSortBy('price_desc'));
  expect(result.result.current.currentPage).toBe(1);
  await waitFor(() =>
    expect(result.result.current.products[0].sellerAskingPricePerUnit).toBe(14),
  );
  act(() =>
    result.result.current.restoreView(
      { originLocation: 'Surat', sortBy: 'newest' },
      99,
    ),
  );
  await waitFor(() => expect(result.result.current.loading).toBe(false));
  expect(result.result.current.currentPage).toBe(1);
  expect(result.result.current.products).toEqual([]);
  result.unmount();
  client.clear();
});

'use client';

import { useState, useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ProductListing } from '@/types/product';
import { catalogueService } from '@/services';
import { vendorQueryKeys } from '@/features/query/keys';
import { catalogueProducts } from '../catalogue-view';
import {
  CatalogueFilterParams,
  CatalogueSortOption,
} from '@/types/service-contracts';

interface UseCatalogueOptions {
  initialPageSize?: number;
  initialPage?: number;
  initialSortBy?: CatalogueSortOption;
  initialFilters?: Partial<CatalogueFilterParams>;
  highlightedProductId?: string | null;
}
const emptyProducts: ProductListing[] = [];

export function useCatalogue(options?: UseCatalogueOptions) {
  const pageSize = options?.initialPageSize ?? 6;

  const [filters, setFilters] = useState<CatalogueFilterParams>({
    sortBy: options?.initialSortBy ?? 'newest',
    ...(options?.initialFilters || {}),
  });
  const [requestedPage, setCurrentPage] = useState(options?.initialPage ?? 1);
  const productsQuery = useQuery({
    queryKey: [...vendorQueryKeys.catalogueProducts, filters],
    queryFn: () => catalogueService.getProducts(filters),
  });
  const loadedProducts: ProductListing[] = productsQuery.data ?? emptyProducts;
  const allProducts = useMemo(
    () => catalogueProducts(loadedProducts, filters),
    [loadedProducts, filters],
  );
  const loading = productsQuery.isPending;
  const error = productsQuery.error?.message ?? null;

  // Distinct filter options
  const metadataQuery = useQuery({
    queryKey: vendorQueryKeys.catalogueMetadata,
    queryFn: async () => {
      const [taxonomy, origins, units] = await Promise.all([
        catalogueService.getFilterTaxonomy(),
        catalogueService.getUniqueOrigins(),
        catalogueService.getUniqueUnits(),
      ]);
      return { ...taxonomy, origins, units };
    },
  });
  const categories = Array.from(
    new Set([
      ...(metadataQuery.data?.categories ?? []),
      ...allProducts
        .map((product) => product.category)
        .filter((name): name is string => !!name),
    ]),
  );
  const subcategories = Array.from(
    new Set([
      ...(metadataQuery.data?.subcategories ?? [])
        .filter(
          (row) =>
            !!filters.category &&
            row.category.toLowerCase() === filters.category.toLowerCase(),
        )
        .map((row) => row.name),
      ...allProducts
        .filter(
          (product) =>
            !!filters.category &&
            product.category?.toLowerCase() === filters.category.toLowerCase(),
        )
        .map((product) => product.subcategory)
        .filter((name): name is string => !!name),
    ]),
  );
  const paths = metadataQuery.data?.commodityPaths;
  const commodities = paths
    ? Array.from(
        new Set(
          paths
            .filter(
              (row) =>
                (!filters.category ||
                  row.category.toLowerCase() ===
                    filters.category.toLowerCase()) &&
                (!filters.subcategory ||
                  row.subcategory?.toLowerCase() ===
                    filters.subcategory.toLowerCase()),
            )
            .map((row) => row.name),
        ),
      )
    : (metadataQuery.data?.commodities ?? []);
  const origins = metadataQuery.data?.origins ?? [];
  const units = metadataQuery.data?.units ?? [];
  const metadataError = metadataQuery.isError;

  // Handle filter changes (resets page to 1)
  const setFilter = useCallback(
    (key: keyof CatalogueFilterParams, value: any) => {
      setFilters((prev) => {
        const next = { ...prev };
        if (value === undefined || value === '' || value === 'all') {
          delete next[key];
        } else {
          next[key] = value;
        }
        if (key === 'category') {
          delete next.subcategory;
          delete next.commodity;
        } else if (key === 'subcategory') {
          delete next.commodity;
        }
        return next;
      });
      setCurrentPage(1);
    },
    [],
  );

  const removeFilter = useCallback(
    (key: keyof CatalogueFilterParams) => {
      if (key === 'minPrice' || key === 'maxPrice') {
        setFilters((prev) => {
          const next = { ...prev };
          delete next.minPrice;
          delete next.maxPrice;
          return next;
        });
        setCurrentPage(1);
      } else setFilter(key, undefined);
    },
    [setFilter],
  );

  const resetFilters = useCallback(() => {
    setFilters({
      sortBy: 'newest',
    });
    setCurrentPage(1);
  }, []);

  const setSortBy = useCallback((sortBy: CatalogueSortOption) => {
    setFilters((prev) => ({ ...prev, sortBy }));
    setCurrentPage(1);
  }, []);

  // Pagination calculation
  const totalCount = allProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.max(1, Math.min(requestedPage, totalPages));

  // Current page items
  const paginatedProducts = useMemo(() => {
    let list = [...allProducts];
    if (options?.highlightedProductId) {
      const idx = list.findIndex((p) => p.id === options.highlightedProductId);
      if (idx > 0) {
        const [highlightedItem] = list.splice(idx, 1);
        list = [highlightedItem, ...list];
      }
    }
    const start = (currentPage - 1) * pageSize;
    return list.slice(start, start + pageSize);
  }, [allProducts, currentPage, pageSize, options?.highlightedProductId]);

  // Active filter count (excluding sortBy)
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.searchQuery) count++;
    if (filters.productId) count++;
    if (filters.category && filters.category !== 'all') count++;
    if (filters.subcategory && filters.subcategory !== 'all') count++;
    if (filters.commodity && filters.commodity !== 'all') count++;
    if (filters.originLocation && filters.originLocation !== 'all') count++;
    if (filters.unit && filters.unit !== 'all') count++;
    if (filters.inStockOnly) count++;
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined)
      count++;
    return count;
  }, [filters]);

  return {
    products: paginatedProducts,
    allProducts,
    totalCount,
    currentPage,
    viewPage: loading ? requestedPage : currentPage,
    totalPages,
    pageSize,
    loading,
    error,
    metadataError,
    filters,
    categories,
    subcategories,
    commodities,
    origins,
    units,
    activeFilterCount,
    setFilter,
    removeFilter,
    resetFilters,
    setSortBy,
    restoreView: useCallback(
      (nextFilters: CatalogueFilterParams, page: number) => {
        setFilters((previous) =>
          JSON.stringify(previous) === JSON.stringify(nextFilters)
            ? previous
            : nextFilters,
        );
        setCurrentPage(page);
      },
      [],
    ),
    refreshing: productsQuery.isFetching,
    loadedCount: loadedProducts.length,
    refreshMetadata: () => metadataQuery.refetch(),
    setPage: setCurrentPage,
    refresh: () => productsQuery.refetch(),
  };
}

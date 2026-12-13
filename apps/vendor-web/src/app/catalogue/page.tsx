'use client';
import { BRAND_CONFIG } from '@/config/brand';

import React, { useState, Suspense, useEffect, useMemo, useRef } from 'react';
import { useCartAddition } from '@/features/query/use-cart-addition';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  PackageSearch,
  ShoppingCart,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  X,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ProductCard } from '@/components/shared/product-card';
import { useCatalogue } from '@/features/catalogue/hooks/use-catalogue';
import { CatalogueSearchBar } from '@/features/catalogue/components/catalogue-search-bar';
import { CatalogueSortSelect } from '@/features/catalogue/components/catalogue-sort-select';
import { ActiveFilterChips } from '@/features/catalogue/components/active-filter-chips';
import {
  CatalogueFilterSidebar,
  CatalogueMobileFilterDialog,
} from '@/features/catalogue/components/catalogue-filter-sidebar';
import { CataloguePagination } from '@/features/catalogue/components/catalogue-pagination';
import { CatalogueEmptyState } from '@/features/catalogue/components/catalogue-empty-state';
import { CatalogueSkeleton } from '@/features/catalogue/components/catalogue-skeleton';
import { NegotiationModal } from '@/features/catalogue/components/negotiation-modal';

function CatalogueContent() {
  const lifetime = useRef({ active: true, busy: false });
  useEffect(() => {
    const life = lifetime.current;
    life.active = true;
    return () => {
      life.active = false;
    };
  }, []);
  const addToCart = useCartAddition();
  const searchParams = useSearchParams();
  const urlProductId = searchParams.get('productId') || searchParams.get('id');
  const urlCategory = searchParams.get('category');
  const urlSearch = searchParams.get('search') || searchParams.get('q');

  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    urlProductId,
  );

  const {
    products,
    allProducts,
    totalCount,
    currentPage,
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
    setPage,
    refresh,
  } = useCatalogue({
    initialPageSize: 6,
    initialSortBy: 'newest',
    initialFilters: {
      ...(urlCategory ? { category: urlCategory } : {}),
      ...(urlSearch ? { searchQuery: urlSearch } : {}),
      ...(urlProductId ? { productId: urlProductId } : {}),
    },
    highlightedProductId: selectedProductId,
  });

  // Synchronize category or search query updates from URL
  useEffect(() => {
    if (urlCategory) {
      setFilter('category', urlCategory);
    }
  }, [urlCategory, setFilter]);

  useEffect(() => {
    if (urlSearch) {
      setFilter('searchQuery', urlSearch);
    }
  }, [urlSearch, setFilter]);

  useEffect(() => {
    if (urlProductId) {
      setSelectedProductId(urlProductId);
    }
  }, [urlProductId]);

  const highlightedProduct = useMemo(() => {
    if (!selectedProductId) return null;
    return allProducts.find((p) => p.id === selectedProductId) || null;
  }, [selectedProductId, allProducts]);

  const [cartSuccessMessage, setCartSuccessMessage] = useState<string | null>(
    null,
  );
  const [cartError, setCartError] = useState<string | null>(null);

  const handleAddToCart = async (productId: string, quantity?: number) => {
    if (lifetime.current.busy) return;
    lifetime.current.busy = true;
    try {
      setCartError(null);
      const addedProduct = products.find((p) => p.id === productId);
      const quantityToAdd = quantity || addedProduct?.minimumOrderQuantity || 1;
      const updatedCart = await addToCart.mutateAsync({
        productId,
        quantity: quantityToAdd,
      });
      if (!lifetime.current.active) return;
      const itemTitle = addedProduct ? addedProduct.title : 'Product';
      const moq = addedProduct ? `${quantityToAdd} ${addedProduct.unit}` : '';
      setCartSuccessMessage(
        `Added ${itemTitle} (${moq}) to cart. Total cart: ${updatedCart.itemCount} items.`,
      );
      // Auto-clear message after 5 seconds
      setTimeout(() => {
        setCartSuccessMessage((prev) =>
          prev?.includes(itemTitle) ? null : prev,
        );
      }, 5000);
    } catch (err: any) {
      if (!lifetime.current.active) return;
      setCartError(err?.message || 'Failed to add item to cart.');
    } finally {
      lifetime.current.busy = false;
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 overflow-x-hidden px-2 sm:px-3 lg:px-4">
      {/* Breadcrumb & Title Header */}
      <div className="space-y-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            Dashboard
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">Catalogue</span>
        </nav>

        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-space text-2xl font-bold tracking-tight text-[#112218] sm:text-3xl">
                Wholesale Commodity Discovery
              </h1>
              <Badge
                variant="outline"
                className="hidden border-[#165B33] bg-[#F0F5F2] font-mono text-[10px] font-bold text-[#104426] uppercase sm:inline-flex"
              >
                {BRAND_CONFIG.name} Catalogue
              </Badge>
            </div>
            <p className="mt-1 font-sans text-sm text-[#475D50]">
              Explore available listings and indicative freight options. Market
              benchmarks appear when a verified feed is connected.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant="secondary"
              className="border border-[#D7E4DC] bg-[#F0F5F2] px-2.5 py-1 font-mono text-xs font-bold text-[#104426]"
            >
              <TrendingUp className="mr-1.5 h-3.5 w-3.5 text-[#165B33]" />
              Corridor: Delhi–Jaipur & Odisha
            </Badge>
          </div>
        </div>
      </div>

      {/* Cart Notification Feedback */}
      {cartSuccessMessage && (
        <Alert
          variant="success"
          className="animate-in fade-in-50 border border-[#15803D] bg-[#F4F9F4]"
        >
          <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
          <div className="flex flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <AlertTitle className="font-mono text-xs font-bold text-[#15803D] uppercase">
                Consignment Added To Cart
              </AlertTitle>
              <AlertDescription className="text-xs font-medium text-[#112218]">
                {cartSuccessMessage}
              </AlertDescription>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                asChild
                size="sm"
                variant="default"
                className="h-8 border-[#166534] bg-[#15803D] text-xs font-bold hover:bg-[#166534]"
              >
                <Link href="/cart">
                  <ShoppingCart className="mr-1 h-3.5 w-3.5" />
                  View Cart
                </Link>
              </Button>
              <button
                type="button"
                onClick={() => setCartSuccessMessage(null)}
                aria-label="Close message"
                className="rounded p-1 text-[#15803D] hover:bg-[#E2F0E2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Alert>
      )}

      {cartError && (
        <Alert variant="destructive" className="animate-in fade-in-50">
          <AlertCircle className="h-5 w-5" />
          <div className="flex-1">
            <AlertTitle className="font-mono text-xs font-bold uppercase">
              Order Requirement
            </AlertTitle>
            <AlertDescription className="text-xs">{cartError}</AlertDescription>
          </div>
          <button
            type="button"
            onClick={() => setCartError(null)}
            className="rounded p-1 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </Alert>
      )}

      {/* Search & Action Bar */}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <CatalogueSearchBar
            value={filters.searchQuery || ''}
            onChange={(q) => setFilter('searchQuery', q)}
          />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <CatalogueMobileFilterDialog
            filters={filters}
            categories={categories}
            subcategories={subcategories}
            commodities={commodities}
            origins={origins}
            units={units}
            onFilterChange={setFilter}
            onResetFilters={resetFilters}
            activeFilterCount={activeFilterCount}
          />

          <CatalogueSortSelect
            value={filters.sortBy || 'newest'}
            onChange={setSortBy}
          />
        </div>
      </div>

      {/* Active Filter Chips */}
      <ActiveFilterChips
        filters={filters}
        onRemoveFilter={removeFilter}
        onClearAll={resetFilters}
      />

      {/* Two Column Layout: Sticky Sidebar + Main Grid */}
      <div className="flex w-full min-w-0 items-start gap-4 pt-1 lg:gap-6">
        {/* Desktop Sidebar */}
        <div className="hidden md:block">
          <CatalogueFilterSidebar
            filters={filters}
            categories={categories}
            subcategories={subcategories}
            commodities={commodities}
            origins={origins}
            units={units}
            onFilterChange={setFilter}
            onResetFilters={resetFilters}
            activeFilterCount={activeFilterCount}
          />
        </div>

        {/* Product Grid Area */}
        <main className="min-w-0 flex-1 space-y-6">
          {/* Highlighted Inquiry from Home Banner */}
          {highlightedProduct && (
            <div className="animate-in fade-in-50 flex flex-col items-start justify-between gap-3 rounded-xl border border-primary/30 bg-accent/60 p-3.5 shadow-xs sm:flex-row sm:items-center sm:p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary font-bold text-white">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-primary uppercase">
                      Marketplace Inquiry Focus
                    </span>
                    <span className="rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#15803D]">
                      Verified Listing
                    </span>
                  </div>
                  <h2 className="font-space text-sm font-bold text-foreground sm:text-base">
                    {highlightedProduct.title}
                  </h2>
                  <p className="font-sans text-xs text-muted-foreground">
                    Wholesale Benchmark: ₹
                    {highlightedProduct.sellerAskingPricePerUnit.toLocaleString(
                      'en-IN',
                    )}
                    /{highlightedProduct.unit} • MOQ:{' '}
                    {highlightedProduct.minimumOrderQuantity}{' '}
                    {highlightedProduct.unit} • Mandi / Hub:{' '}
                    {highlightedProduct.originLocation}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                <NegotiationModal
                  product={highlightedProduct}
                  initialQuantity={highlightedProduct.minimumOrderQuantity}
                  trigger={
                    <Button
                      size="sm"
                      className="font-space h-8 bg-primary text-xs font-semibold text-primary-foreground shadow-xs hover:bg-[#104426]"
                    >
                      <ShoppingCart className="mr-1.5 h-3.5 w-3.5" />
                      Request Quote
                    </Button>
                  }
                />
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="font-space h-8 text-xs font-semibold"
                >
                  <Link href="/negotiations">
                    Trade Chat
                    <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedProductId(null)}
                  className="rounded-lg p-1.5 font-mono text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  title="Dismiss highlight"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Header Bar with Live Result Count */}
          <div className="flex items-center justify-between border-b border-border pb-2 font-mono text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="num-tabular font-bold text-foreground">
                {totalCount} {totalCount === 1 ? 'Listing' : 'Listings'} Found
              </span>
              <span>•</span>
              <span className="text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
            </div>

            <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
              <span>Market feed status: not connected</span>
            </div>
          </div>

          {/* Filter metadata warning */}
          {metadataError && (
            <Alert variant="destructive">
              <AlertCircle className="h-5 w-5" />
              <AlertTitle>Some filters are unavailable</AlertTitle>
              <AlertDescription>
                Reload this page to try loading filter options again.
              </AlertDescription>
            </Alert>
          )}

          {/* Loading Skeleton */}
          {loading && <CatalogueSkeleton count={pageSize} />}

          {/* Error Banner */}
          {!loading && error && (
            <Alert variant="destructive">
              <AlertCircle className="h-5 w-5" />
              <AlertTitle>Failed to load catalogue</AlertTitle>
              <AlertDescription className="mt-2 flex items-center justify-between">
                <span>{error}</span>
                <Button size="sm" variant="outline" onClick={refresh}>
                  Try Again
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {/* Empty Results State */}
          {!loading && !error && products.length === 0 && (
            <CatalogueEmptyState
              onResetFilters={resetFilters}
              searchQuery={filters.searchQuery}
            />
          )}

          {/* Products Grid */}
          {!loading && !error && products.length > 0 && (
            <>
              <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isHighlighted={product.id === selectedProductId}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>

              {/* Numbered Pagination */}
              <CataloguePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalCount}
                pageSize={pageSize}
                onPageChange={setPage}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function CataloguePage() {
  return (
    <Suspense fallback={<CatalogueSkeleton count={6} />}>
      <CatalogueContent />
    </Suspense>
  );
}

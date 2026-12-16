'use client';
import { Suspense, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ProductCard } from '@/components/shared/product-card';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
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
import {
  catalogueUrl,
  readCatalogueView,
  productDetailsUrl,
} from '@/features/catalogue/catalogue-view';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

function CatalogueContent() {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const resultsRef = useRef<HTMLElement>(null);
  const params = useSearchParams(),
    query = params.toString(),
    initial = readCatalogueView(new URLSearchParams(query)),
    lastWritten = useRef(query);
  const {
    products,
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
    refreshing,
    loadedCount,
    refreshMetadata,
    restoreView,
    viewPage,
  } = useCatalogue({
    initialPageSize: 6,
    initialFilters: initial.filters,
    initialPage: initial.page,
  });
  useEffect(() => {
    if (query !== lastWritten.current) {
      lastWritten.current = query;
      const view = readCatalogueView(new URLSearchParams(query));
      restoreView(view.filters, view.page);
    }
  }, [query, restoreView]);
  useEffect(() => {
    const href = catalogueUrl(filters, viewPage);
    const next = href.split('?')[1] ?? '';
    if (
      window.location.pathname === '/catalogue' &&
      window.location.search.slice(1) !== next
    ) {
      lastWritten.current = next;
      window.history.replaceState(null, '', href);
    }
  }, [filters, viewPage]);
  const returnTo = catalogueUrl(filters, currentPage);
  const filterProps = {
    filters,
    categories,
    subcategories,
    commodities,
    origins,
    units,
    onFilterChange: setFilter,
    onResetFilters: resetFilters,
    activeFilterCount,
  };
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {vt('m103451395067')}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {vt('m80f1fbc36118')}
          </p>
        </div>
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => void refresh()}
          disabled={refreshing}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
          />
          {vt('m1d82be86a59e')}
        </Button>
      </header>
      <section
        aria-label={vt('mee5943546e93')}
        className="space-y-4 rounded-xl border bg-white p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <CatalogueSearchBar
              value={filters.searchQuery ?? ''}
              onChange={(value) => setFilter('searchQuery', value)}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CatalogueMobileFilterDialog {...filterProps} />
            <CatalogueSortSelect
              value={filters.sortBy ?? 'newest'}
              onChange={setSortBy}
            />
          </div>
        </div>
        <ActiveFilterChips
          filters={filters}
          onRemoveFilter={removeFilter}
          onClearAll={resetFilters}
        />
        {filters.sortBy && filters.sortBy !== 'newest' && (
          <p className="text-sm text-muted-foreground">{vt('m662508a62959')}</p>
        )}
      </section>
      <div className="flex min-w-0 items-start gap-6">
        <div
          aria-label={vt('m8bc26db75b8c')}
          className="hidden shrink-0 md:block"
        >
          <CatalogueFilterSidebar {...filterProps} />
        </div>
        <section
          aria-label={vt('ma3beec0958d3')}
          ref={resultsRef}
          aria-busy={refreshing}
          className="min-w-0 flex-1 scroll-mt-24 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold" role="status">
              {loading
                ? vt('m6cf3610abca3')
                : error
                  ? vt('ma970ae440c8b')
                  : vt('m990f0e06ab44', {
                      v0: totalCount,
                      v1:
                        totalCount === 1
                          ? vt('m0fc4dfc4feb3')
                          : vt('m8a836f245cd6'),
                    })}
            </h2>
            {!loading && !error && totalCount > 0 && (
              <span className="text-sm text-muted-foreground">
                {vt('m0a30a815d67d')} {currentPage} {vt('m28391d3bc64e')}{' '}
                {totalPages}
              </span>
            )}
          </div>
          {metadataError && (
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{vt('m32bc26399b61')}</AlertTitle>
              <AlertDescription>
                {vt('m39326ccaad1e')}{' '}
                <Button
                  variant="outline"
                  className="ml-2"
                  onClick={() => void refreshMetadata()}
                >
                  {vt('mb3bfa71ecfea')}
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {loading ? (
            <CatalogueSkeleton count={pageSize} />
          ) : error ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{vt('m78954f54eb14')}</AlertTitle>
              <AlertDescription>
                {workflowError(error)}
                <Button
                  variant="outline"
                  className="ml-2"
                  onClick={() => void refresh()}
                >
                  {vt('mdf0fe9e00d35')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : products.length === 0 ? (
            <CatalogueEmptyState
              onResetFilters={resetFilters}
              searchQuery={filters.searchQuery}
              hasFilters={activeFilterCount > 0 || Boolean(filters.productId)}
            />
          ) : (
            <>
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    detailsHref={productDetailsUrl(product.id, returnTo)}
                    fresh={!refreshing}
                  />
                ))}
              </div>
              <CataloguePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalCount}
                pageSize={pageSize}
                onPageChange={(next) => {
                  setPage(next);
                  resultsRef.current?.scrollIntoView({ block: 'start' });
                }}
              />
            </>
          )}
          {!loading && !error && (
            <p className="text-sm text-muted-foreground">
              {loadedCount} {vt('m5b8aa473adca')}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
function ScopedCatalogue() {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <CatalogueContent key={`${status}:${user?.id ?? ''}:${activeBusinessId}`} />
  );
}
export default function CataloguePage() {
  return (
    <Suspense fallback={<CatalogueSkeleton count={6} />}>
      <ScopedCatalogue />
    </Suspense>
  );
}

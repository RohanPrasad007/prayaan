'use client';

import React, { useState } from 'react';
import { Filter, RotateCcw, SlidersHorizontal, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { CatalogueFilterParams } from '@/types/service-contracts';

interface CatalogueFilterProps {
  filters: CatalogueFilterParams;
  categories?: string[];
  subcategories: string[];
  commodities: string[];
  origins: string[];
  units: string[];
  onFilterChange: (key: keyof CatalogueFilterParams, value: any) => void;
  onResetFilters: () => void;
  activeFilterCount: number;
}

function TaxonomyFilter({
  label,
  searchLabel,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  searchLabel: string;
  allLabel: string;
  options: string[];
  value?: string;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const visible = options.filter((option) =>
    option.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="font-mono text-xs font-bold text-[#526A5B] uppercase">
        {label}
      </legend>
      <Input
        aria-label={searchLabel}
        placeholder={searchLabel}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="flex max-h-48 flex-col space-y-1 overflow-y-auto pr-1">
        {[allLabel, ...visible].map((option, index) => {
          const selected =
            index === 0
              ? !value || value === 'all'
              : value?.toLowerCase() === option.toLowerCase();
          return (
            <button
              key={index === 0 ? '__all' : option}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(index === 0 || selected ? 'all' : option)}
              className={`flex items-center justify-between rounded px-2.5 py-1.5 text-left text-xs ${selected ? 'border border-[#165B33] bg-[#E6F4EC] font-bold text-[#104426]' : 'text-[#475D50] hover:bg-[#F0F5F2]'}`}
            >
              <span className="break-words">{option}</span>
              {selected && (
                <Check className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
              )}
            </button>
          );
        })}
        {!visible.length && (
          <p role="status" className="text-xs">
            No matches
          </p>
        )}
      </div>
    </fieldset>
  );
}

export function CatalogueFilterContent({
  filters,
  categories,
  subcategories,
  commodities,
  origins,
  units,
  onFilterChange,
  onResetFilters,
  activeFilterCount,
}: CatalogueFilterProps) {
  const [minPriceInput, setMinPriceInput] = useState(
    filters.minPrice !== undefined ? String(filters.minPrice) : '',
  );
  const [maxPriceInput, setMaxPriceInput] = useState(
    filters.maxPrice !== undefined ? String(filters.maxPrice) : '',
  );

  const handleApplyPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const min = minPriceInput ? Number(minPriceInput) : undefined;
    const max = maxPriceInput ? Number(maxPriceInput) : undefined;
    onFilterChange('minPrice', isNaN(min as number) ? undefined : min);
    onFilterChange('maxPrice', isNaN(max as number) ? undefined : max);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-[#D7E4DC] pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#165B33]" />
          <h3 className="font-space text-sm font-bold tracking-wide text-[#112218] uppercase">
            Filter Listings
          </h3>
          {activeFilterCount > 0 && (
            <Badge
              variant="default"
              className="h-5 bg-[#165B33] px-1.5 font-mono text-[10px] font-bold text-white"
            >
              {activeFilterCount}
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetFilters}
            className="flex items-center gap-1 font-mono text-xs font-bold text-[#165B33] transition-colors hover:text-[#104426]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      {/* Stock status toggle */}
      <div className="space-y-2">
        <label className="block font-mono text-xs font-bold tracking-wider text-[#526A5B] uppercase">
          Availability
        </label>
        <div className="flex items-center space-x-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
          <Checkbox
            id="inStockOnly"
            checked={!!filters.inStockOnly}
            onCheckedChange={(checked) =>
              onFilterChange('inStockOnly', !!checked)
            }
          />
          <label
            htmlFor="inStockOnly"
            className="cursor-pointer text-xs leading-none font-medium text-[#112218] select-none"
          >
            In Stock Only (Ready Dispatch)
          </label>
        </div>
      </div>

      <TaxonomyFilter
        label="B2B Main Category"
        searchLabel="Search categories"
        allLabel="All Categories"
        options={categories ?? []}
        value={filters.category}
        onChange={(value) => onFilterChange('category', value)}
      />
      {subcategories.length > 0 && (
        <TaxonomyFilter
          key={`sub:${filters.category}`}
          label="Subcategory"
          searchLabel="Search subcategories"
          allLabel="All Subcategories"
          options={subcategories}
          value={filters.subcategory}
          onChange={(value) => onFilterChange('subcategory', value)}
        />
      )}
      <TaxonomyFilter
        key={`product:${filters.category}:${filters.subcategory}`}
        label="Commodity Type"
        searchLabel="Search product types"
        allLabel="All Commodities"
        options={commodities}
        value={filters.commodity}
        onChange={(value) => onFilterChange('commodity', value)}
      />

      {/* Mandi Origin */}
      <div className="space-y-2">
        <label className="block font-mono text-xs font-bold tracking-wider text-[#526A5B] uppercase">
          Mandi Origin
        </label>
        <div className="flex max-h-40 flex-col space-y-1 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => onFilterChange('originLocation', 'all')}
            className={`flex items-center justify-between rounded px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
              !filters.originLocation || filters.originLocation === 'all'
                ? 'border border-[#165B33] bg-[#E6F4EC] font-bold text-[#104426]'
                : 'text-[#475D50] hover:bg-[#F0F5F2]'
            }`}
          >
            <span>All Mandi Locations</span>
            {(!filters.originLocation || filters.originLocation === 'all') && (
              <Check className="h-3.5 w-3.5 text-[#165B33]" />
            )}
          </button>
          {origins.map((origin) => {
            const isSelected =
              filters.originLocation?.toLowerCase() === origin.toLowerCase();
            return (
              <button
                key={origin}
                type="button"
                onClick={() =>
                  onFilterChange('originLocation', isSelected ? 'all' : origin)
                }
                className={`flex items-center justify-between rounded px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  isSelected
                    ? 'border border-[#165B33] bg-[#E6F4EC] font-bold text-[#104426]'
                    : 'text-[#475D50] hover:bg-[#F0F5F2]'
                }`}
              >
                <span className="truncate">{origin}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Standard Unit */}
      <div className="space-y-2">
        <label className="block font-mono text-xs font-bold tracking-wider text-[#526A5B] uppercase">
          Standard Unit
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onFilterChange('unit', 'all')}
            className={`rounded border px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
              !filters.unit || filters.unit === 'all'
                ? 'border-[#104426] bg-[#165B33] text-white'
                : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
            }`}
          >
            All
          </button>
          {units.map((unit) => {
            const isSelected = filters.unit === unit;
            return (
              <button
                key={unit}
                type="button"
                onClick={() =>
                  onFilterChange('unit', isSelected ? 'all' : unit)
                }
                className={`rounded border px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                  isSelected
                    ? 'border-[#104426] bg-[#165B33] text-white'
                    : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
                }`}
              >
                {unit}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range Filter */}
      <div className="space-y-2">
        <label className="block font-mono text-xs font-bold tracking-wider text-[#526A5B] uppercase">
          Asking Price Range (₹)
        </label>
        <form onSubmit={handleApplyPrice} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-0.5 block font-mono text-[10px] text-[#526A5B]">
                Min (₹)
              </span>
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                className="h-8 border-[#D7E4DC] font-mono text-xs"
              />
            </div>
            <div>
              <span className="mb-0.5 block font-mono text-[10px] text-[#526A5B]">
                Max (₹)
              </span>
              <Input
                type="number"
                min={0}
                placeholder="Max"
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                className="h-8 border-[#D7E4DC] font-mono text-xs"
              />
            </div>
          </div>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="h-8 w-full border-[#D7E4DC] font-mono text-xs font-bold hover:border-[#165B33]"
          >
            Apply Price Filter
          </Button>
        </form>
      </div>
    </div>
  );
}

export function CatalogueFilterSidebar(props: CatalogueFilterProps) {
  return (
    <aside className="shadow-earth-sm sticky top-24 w-64 shrink-0 space-y-6 self-start rounded-lg border border-[#D7E4DC] bg-white p-4 lg:w-72">
      <CatalogueFilterContent {...props} />
    </aside>
  );
}

export function CatalogueMobileFilterDialog(props: CatalogueFilterProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="default"
          className="relative h-12 border border-[#D7E4DC] px-3 font-bold md:hidden"
        >
          <Filter className="mr-1.5 h-4 w-4 text-[#165B33]" />
          <span>Filters</span>
          {props.activeFilterCount > 0 && (
            <span className="ml-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#165B33] font-mono text-[10px] font-bold text-white">
              {props.activeFilterCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] w-[92vw] max-w-md overflow-y-auto bg-[#F6F9F7] p-5">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center gap-2 text-lg font-bold text-[#112218]">
            <SlidersHorizontal className="h-5 w-5 text-[#165B33]" />
            Commodity Filters
          </DialogTitle>
        </DialogHeader>

        <div className="pt-2">
          <CatalogueFilterContent {...props} />
        </div>

        <div className="flex gap-2 border-t border-[#D7E4DC] pt-4">
          <Button
            variant="default"
            className="flex-1 font-bold"
            onClick={() => setOpen(false)}
          >
            View Results
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

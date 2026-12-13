'use client';

import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CatalogueFilterParams } from '@/types/service-contracts';

interface ActiveFilterChipsProps {
  filters: CatalogueFilterParams;
  onRemoveFilter: (key: keyof CatalogueFilterParams) => void;
  onClearAll: () => void;
}

export function ActiveFilterChips({
  filters,
  onRemoveFilter,
  onClearAll,
}: ActiveFilterChipsProps) {
  const activeChips: {
    key: keyof CatalogueFilterParams;
    label: string;
    value: string;
  }[] = [];

  if (filters.searchQuery) {
    activeChips.push({
      key: 'searchQuery',
      label: 'Search',
      value: `"${filters.searchQuery}"`,
    });
  }

  if (filters.category && filters.category !== 'all') {
    activeChips.push({
      key: 'category',
      label: 'Category',
      value: filters.category,
    });
  }

  if (filters.subcategory && filters.subcategory !== 'all') {
    activeChips.push({
      key: 'subcategory',
      label: 'Subcategory',
      value: filters.subcategory,
    });
  }

  if (filters.commodity && filters.commodity !== 'all') {
    activeChips.push({
      key: 'commodity',
      label: 'Commodity',
      value: filters.commodity,
    });
  }

  if (filters.originLocation && filters.originLocation !== 'all') {
    activeChips.push({
      key: 'originLocation',
      label: 'Origin',
      value: filters.originLocation,
    });
  }

  if (filters.unit && filters.unit !== 'all') {
    activeChips.push({
      key: 'unit',
      label: 'Unit',
      value: filters.unit,
    });
  }

  if (filters.inStockOnly) {
    activeChips.push({
      key: 'inStockOnly',
      label: 'Status',
      value: 'In Stock Only',
    });
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const min = filters.minPrice ?? 0;
    const max =
      filters.maxPrice !== undefined
        ? `₹${filters.maxPrice.toLocaleString()}`
        : 'Any';
    activeChips.push({
      key: 'minPrice',
      label: 'Price',
      value: `₹${min.toLocaleString()} – ${max}`,
    });
  }

  if (activeChips.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1 pb-2">
      <span className="shrink-0 font-mono text-xs font-bold text-[#526A5B] uppercase">
        Active Filters:
      </span>

      {activeChips.map((chip) => (
        <Badge
          key={chip.key}
          variant="secondary"
          className="flex items-center gap-1.5 border border-[#165B33] bg-[#E6F4EC] py-0.5 pr-1.5 pl-2 font-mono text-xs font-bold text-[#104426] shadow-sm"
        >
          <span>
            {chip.label}: {chip.value}
          </span>
          <button
            type="button"
            onClick={() => onRemoveFilter(chip.key)}
            aria-label={`Remove filter ${chip.label}`}
            className="rounded p-0.5 transition-colors hover:bg-[#165B33] hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}

      <Button
        variant="ghost"
        size="sm"
        onClick={onClearAll}
        className="h-7 px-2 font-mono text-xs font-bold text-[#165B33] hover:bg-[#E6F4EC] hover:text-[#104426]"
      >
        <RotateCcw className="mr-1 h-3 w-3" />
        Clear All
      </Button>
    </div>
  );
}

'use client';

import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CatalogueFilterParams } from '@/types/service-contracts';
import { useReferenceLabel } from '@/i18n/reference-label';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const workflowText = useWorkflowPresentation();
  const referenceLabel = useReferenceLabel();

  const vt = useWorkflowMessages();

  const activeChips: {
    key: keyof CatalogueFilterParams;
    label: string;
    value: string;
  }[] = [];

  if (filters.productId)
    activeChips.push({
      key: 'productId',
      label: 'Listing',
      value: 'Selected listing',
    });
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
      value: 'Stocked listings only',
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
      <span className="shrink-0 text-sm font-semibold text-[#526A5B]">
        {vt('m9f5b0c954dc9')}
      </span>

      {activeChips.map((chip) => (
        <Badge
          key={chip.key}
          variant="secondary"
          className="flex items-center gap-1.5 border border-[#165B33] bg-[#E6F4EC] py-1 pr-1.5 pl-2 text-sm font-bold text-[#104426] shadow-sm"
        >
          <span>
            {workflowText(chip.label)}:{' '}
            {['category', 'subcategory', 'commodity', 'unit'].includes(chip.key)
              ? referenceLabel(chip.value)
              : chip.key === 'productId' || chip.key === 'inStockOnly'
                ? workflowText(chip.value)
                : chip.value}
          </span>
          <button
            type="button"
            onClick={() => onRemoveFilter(chip.key)}
            aria-label={vt('m3c571997bca0', { v0: workflowText(chip.label) })}
            className="flex min-h-8 min-w-8 items-center justify-center rounded p-1 transition-colors hover:bg-[#165B33] hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}

      <Button
        variant="ghost"
        size="sm"
        onClick={onClearAll}
        className="min-h-11 px-2 text-sm font-bold text-[#165B33] hover:bg-[#E6F4EC] hover:text-[#104426]"
      >
        <RotateCcw className="mr-1 h-3 w-3" />
        {vt('mddceb7adfdb8')}
      </Button>
    </div>
  );
}

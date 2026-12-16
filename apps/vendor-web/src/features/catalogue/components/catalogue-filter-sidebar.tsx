'use client';

import React, { useState, useId } from 'react';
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
import { rupeesToMinor } from '@/lib/money-adapter';
import { CatalogueFilterParams } from '@/types/service-contracts';
import { useWorkflowMessages } from '@/i18n/workflow-messages';
import { useReferenceLabel } from '@/i18n/reference-label';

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
  translateOptions = false,
}: {
  label: string;
  searchLabel: string;
  allLabel: string;
  options: string[];
  value?: string;
  onChange: (value: string) => void;
  translateOptions?: boolean;
}) {
  const vt = useWorkflowMessages();
  const referenceLabel = useReferenceLabel();
  const display = (original: string) =>
    translateOptions ? referenceLabel(original) : original;

  const [query, setQuery] = useState('');
  const visible = [...new Set(options)].filter(
    (option) =>
      option.toLowerCase().includes(query.trim().toLowerCase()) ||
      display(option).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-bold text-[#526A5B]">{label}</legend>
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
              className={`flex min-h-11 items-center justify-between rounded px-2.5 py-2 text-left text-sm ${selected ? 'border border-[#165B33] bg-[#E6F4EC] font-bold text-[#104426]' : 'text-[#475D50] hover:bg-[#F0F5F2]'}`}
            >
              <span className="break-words">
                {index === 0 ? option : display(option)}
              </span>
              {selected && (
                <Check className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
              )}
            </button>
          );
        })}
        {!visible.length && (
          <p role="status" className="text-sm">
            {vt('m2df01a03ff43')}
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
  const vt = useWorkflowMessages();
  const referenceLabel = useReferenceLabel();

  const uid = useId();
  const priceScope = JSON.stringify(filters);
  const [priceDraft, setPriceDraft] = useState<{
    scope: string;
    min: string;
    max: string;
  }>();
  const [priceError, setPriceError] = useState('');
  const minPriceInput =
    priceDraft?.scope === priceScope
      ? priceDraft.min
      : String(filters.minPrice ?? '');
  const maxPriceInput =
    priceDraft?.scope === priceScope
      ? priceDraft.max
      : String(filters.maxPrice ?? '');
  const handleApplyPrice = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (minPriceInput) rupeesToMinor(minPriceInput);
      if (maxPriceInput) rupeesToMinor(maxPriceInput);
      if (
        minPriceInput &&
        maxPriceInput &&
        Number(minPriceInput) > Number(maxPriceInput)
      )
        throw Error('Minimum price cannot exceed maximum price.');
      setPriceError('');
      onFilterChange(
        'minPrice',
        minPriceInput ? Number(minPriceInput) : undefined,
      );
      onFilterChange(
        'maxPrice',
        maxPriceInput ? Number(maxPriceInput) : undefined,
      );
    } catch (reason) {
      setPriceError(
        reason instanceof Error ? reason.message : 'Enter a valid price range.',
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-[#D7E4DC] pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#165B33]" />
          <h3 className="font-space text-sm font-bold tracking-wide text-[#112218]">
            {vt('mf968765f5a19')}
          </h3>
          {activeFilterCount > 0 && (
            <Badge
              variant="default"
              className="h-5 bg-[#165B33] px-1.5 text-sm font-bold text-white"
            >
              {activeFilterCount}
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetFilters}
            className="flex items-center gap-1 text-sm font-bold text-[#165B33] transition-colors hover:text-[#104426]"
          >
            <RotateCcw className="h-3 w-3" />
            {vt('mdaee7606b339')}
          </button>
        )}
      </div>

      {/* Sale unit */}
      <div className="space-y-2">
        <label className="block text-sm font-bold tracking-wider text-[#526A5B]">
          {vt('ma1c3b985e8c5')}
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onFilterChange('unit', 'all')}
            className={`min-h-11 min-w-11 rounded border px-2.5 py-2 text-sm font-bold transition-colors ${
              !filters.unit || filters.unit === 'all'
                ? 'border-[#104426] bg-[#165B33] text-white'
                : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
            }`}
          >
            {vt('ma52ace420f21')}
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
                className={`min-h-11 min-w-11 rounded border px-2.5 py-2 text-sm font-bold transition-colors ${
                  isSelected
                    ? 'border-[#104426] bg-[#165B33] text-white'
                    : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33]'
                }`}
              >
                {referenceLabel(unit)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stock status toggle */}
      <div className="space-y-2">
        <label className="block text-sm font-bold tracking-wider text-[#526A5B]">
          {vt('m12f67f8539c4')}
        </label>
        <div className="flex items-center space-x-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
          <Checkbox
            id={`${uid}-inStockOnly`}
            checked={!!filters.inStockOnly}
            onCheckedChange={(checked) =>
              onFilterChange('inStockOnly', !!checked)
            }
          />
          <label
            htmlFor={`${uid}-inStockOnly`}
            className="cursor-pointer text-sm leading-none font-medium text-[#112218] select-none"
          >
            {vt('mdb5ef262e5bc')}
          </label>
        </div>
      </div>

      <TaxonomyFilter
        label={vt('m292c06f0045a')}
        searchLabel={vt('md03ec37c5f39')}
        allLabel={vt('mfe3b58f14752')}
        options={categories ?? []}
        translateOptions
        value={filters.category}
        onChange={(value) => onFilterChange('category', value)}
      />
      {subcategories.length > 0 && (
        <TaxonomyFilter
          key={`sub:${filters.category}`}
          label={vt('mf44f9a8ccdcf')}
          searchLabel={vt('m434304feaa7c')}
          allLabel={vt('m7463ce3a843f')}
          options={subcategories}
          translateOptions
          value={filters.subcategory}
          onChange={(value) => onFilterChange('subcategory', value)}
        />
      )}
      <TaxonomyFilter
        key={`product:${filters.category}:${filters.subcategory}`}
        label={vt('m6fee4ea29a07')}
        searchLabel={vt('md740ff8d7286')}
        allLabel={vt('me898de0cf007')}
        options={commodities}
        translateOptions
        value={filters.commodity}
        onChange={(value) => onFilterChange('commodity', value)}
      />

      {/* Pickup city */}
      <div className="space-y-2">
        <label className="block text-sm font-bold tracking-wider text-[#526A5B]">
          {vt('m618757ffd0cb')}
        </label>
        <div className="flex max-h-40 flex-col space-y-1 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => onFilterChange('originLocation', 'all')}
            className={`flex min-h-11 items-center justify-between rounded px-2.5 py-2 text-left text-sm font-medium transition-colors ${
              !filters.originLocation || filters.originLocation === 'all'
                ? 'border border-[#165B33] bg-[#E6F4EC] font-bold text-[#104426]'
                : 'text-[#475D50] hover:bg-[#F0F5F2]'
            }`}
          >
            <span>{vt('m281685a44896')}</span>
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
                className={`flex min-h-11 items-center justify-between rounded px-2.5 py-2 text-left text-sm font-medium transition-colors ${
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

      {/* Price Range Filter */}
      <div className="space-y-2">
        <label className="block text-sm font-bold tracking-wider text-[#526A5B]">
          {vt('mf15a57c07be1')}
        </label>
        <form noValidate onSubmit={handleApplyPrice} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-0.5 block text-sm text-[#526A5B]">
                {vt('m1118ab2ae9ee')}
              </span>
              <Input
                type="number"
                aria-label={vt('md9c83a257e45')}
                step="0.01"
                min={0}
                placeholder="0"
                value={minPriceInput}
                onChange={(e) =>
                  setPriceDraft({
                    scope: priceScope,
                    min: e.target.value,
                    max: maxPriceInput,
                  })
                }
                className="min-h-11 border-[#D7E4DC] text-sm"
              />
            </div>
            <div>
              <span className="mb-0.5 block text-sm text-[#526A5B]">
                {vt('m56f03dac2647')}
              </span>
              <Input
                type="number"
                aria-label={vt('ma81b1ce63c42')}
                step="0.01"
                min={0}
                placeholder={vt('ma1a5936d3b0f')}
                value={maxPriceInput}
                onChange={(e) =>
                  setPriceDraft({
                    scope: priceScope,
                    min: minPriceInput,
                    max: e.target.value,
                  })
                }
                className="min-h-11 border-[#D7E4DC] text-sm"
              />
            </div>
          </div>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="min-h-11 w-full border-[#D7E4DC] text-sm font-bold hover:border-[#165B33]"
          >
            {vt('mbb5979c89a2b')}
          </Button>
          {priceError && (
            <p role="alert" className="text-sm text-destructive">
              {priceError}
            </p>
          )}
          <p className="text-sm text-muted-foreground">{vt('mb180f8598591')}</p>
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
  const vt = useWorkflowMessages();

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
          <span>{vt('m546ebb8eb993')}</span>
          {props.activeFilterCount > 0 && (
            <span className="ml-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#165B33] text-sm font-bold text-white">
              {props.activeFilterCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] w-[92vw] max-w-md overflow-y-auto bg-[#F6F9F7] p-5">
        <DialogHeader>
          <DialogTitle className="font-space flex items-center gap-2 text-lg font-bold text-[#112218]">
            <SlidersHorizontal className="h-5 w-5 text-[#165B33]" />
            {vt('md0c39f7191ce')}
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
            {vt('m17165cca344e')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

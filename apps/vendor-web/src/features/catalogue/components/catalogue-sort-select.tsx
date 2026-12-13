'use client';

import React from 'react';
import { ArrowUpDown } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CatalogueSortOption } from '@/types/service-contracts';

interface CatalogueSortSelectProps {
  value: CatalogueSortOption;
  onChange: (value: CatalogueSortOption) => void;
}

export function CatalogueSortSelect({
  value,
  onChange,
}: CatalogueSortSelectProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="hidden shrink-0 font-mono text-xs font-bold text-[#526A5B] uppercase sm:inline">
        Sort By:
      </span>
      <Select
        value={value}
        onValueChange={(v) => onChange(v as CatalogueSortOption)}
      >
        <SelectTrigger className="h-10 w-[180px] border border-[#D7E4DC] bg-white font-mono text-xs font-bold text-[#112218] sm:w-[200px]">
          <div className="flex items-center gap-1.5 truncate">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
            <SelectValue placeholder="Sort listings" />
          </div>
        </SelectTrigger>
        <SelectContent className="border border-[#D7E4DC] bg-[#F6F9F7]">
          <SelectItem value="price_asc" className="font-mono text-xs">
            Price: Low to High
          </SelectItem>
          <SelectItem value="price_desc" className="font-mono text-xs">
            Price: High to Low
          </SelectItem>
          <SelectItem value="quantity_desc" className="font-mono text-xs">
            Stock: High to Low
          </SelectItem>
          <SelectItem value="newest" className="font-mono text-xs">
            Recently Listed
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

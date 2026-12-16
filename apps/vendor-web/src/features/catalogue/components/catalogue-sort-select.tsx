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
import { useWorkflowMessages } from '@/i18n/workflow-messages';

interface CatalogueSortSelectProps {
  value: CatalogueSortOption;
  onChange: (value: CatalogueSortOption) => void;
}

export function CatalogueSortSelect({
  value,
  onChange,
}: CatalogueSortSelectProps) {
  const vt = useWorkflowMessages();

  return (
    <div className="flex items-center gap-2">
      <span className="hidden shrink-0 text-sm font-semibold text-[#526A5B] sm:inline">
        {vt('m3dc4a5bbef9a')}
      </span>
      <Select
        value={value}
        onValueChange={(v) => onChange(v as CatalogueSortOption)}
      >
        <SelectTrigger
          aria-label={vt('m4aa3cd305dd0')}
          className="h-11 w-[180px] border border-[#D7E4DC] bg-white text-sm font-bold text-[#112218] sm:w-[200px]"
        >
          <div className="flex items-center gap-1.5 truncate">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
            <SelectValue placeholder={vt('m4aa3cd305dd0')} />
          </div>
        </SelectTrigger>
        <SelectContent className="border border-[#D7E4DC] bg-[#F6F9F7]">
          <SelectItem value="price_asc" className="text-sm">
            {vt('m3044c75602f0')}
          </SelectItem>
          <SelectItem value="price_desc" className="text-sm">
            {vt('m8abbc1606cfd')}
          </SelectItem>
          <SelectItem value="quantity_desc" className="text-sm">
            {vt('m4c5cc859e7a4')}
          </SelectItem>
          <SelectItem value="newest" className="text-sm">
            {vt('mffb6f5764bdd')}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

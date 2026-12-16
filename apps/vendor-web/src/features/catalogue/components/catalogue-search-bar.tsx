'use client';

import React from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface CatalogueSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSearch?: () => void;
  placeholder?: string;
}

export function CatalogueSearchBar({
  value,
  onChange,
  onSearch,
  placeholder = 'Search products or listing descriptions',
}: CatalogueSearchBarProps) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChange(value);
    onSearch?.();
  };

  const handleClear = () => {
    onChange('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex w-full items-center gap-2"
    >
      <div className="relative flex-1">
        <Input
          type="search"
          aria-label={vt('mc65cb6b210b9')}
          value={value}
          onChange={(e) => {
            // Instant update on typing
            onChange(e.target.value);
          }}
          placeholder={workflowText(placeholder)}
          className="h-12 border border-[#D7E4DC] bg-white pr-10 pl-11 font-sans text-base font-medium focus-visible:border-[#165B33]"
        />
        <Search className="absolute top-3.5 left-3.5 h-5 w-5 text-[#526A5B]" />
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={vt('me35d6b7af522')}
            className="absolute top-3.5 right-3 rounded p-1 text-[#526A5B] transition-colors hover:text-[#104426]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <Button
        type="submit"
        className="hidden h-12 shrink-0 px-5 font-bold sm:inline-flex"
      >
        <span>{vt('m49c266baaaa7')}</span>
      </Button>
    </form>
  );
}

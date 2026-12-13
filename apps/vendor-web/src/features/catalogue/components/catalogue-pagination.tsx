'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CataloguePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function CataloguePagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: CataloguePaginationProps) {
  if (totalPages <= 1 && totalItems <= pageSize) {
    return (
      <div className="flex items-center justify-between border-t border-[#D7E4DC] py-4 font-mono text-xs text-[#526A5B]">
        <span>
          Showing{' '}
          <strong className="num-tabular text-[#112218]">{totalItems}</strong>{' '}
          of{' '}
          <strong className="num-tabular text-[#112218]">{totalItems}</strong>{' '}
          commodities
        </span>
      </div>
    );
  }

  const startIdx = (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers with max 5 visible items
  const pages: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    pages.push(i);
  }

  return (
    <div className="flex flex-col items-center justify-between gap-4 border-t-2 border-[#D7E4DC] py-6 sm:flex-row">
      <div className="font-mono text-xs text-[#475D50]">
        Showing{' '}
        <strong className="num-tabular text-[#112218]">
          {startIdx}–{endIdx}
        </strong>{' '}
        of <strong className="num-tabular text-[#112218]">{totalItems}</strong>{' '}
        commodities
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous Page"
          className="h-9 border border-[#D7E4DC] px-2.5 font-mono text-xs font-bold disabled:opacity-40"
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          <span className="hidden sm:inline">Prev</span>
        </Button>

        {pages.map((p) => {
          const isActive = p === currentPage;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`h-9 min-w-9 rounded border px-2.5 font-mono text-xs font-bold transition-colors ${
                isActive
                  ? 'shadow-stamp-sm border-[#104426] bg-[#165B33] text-white'
                  : 'border-[#D7E4DC] bg-white text-[#475D50] hover:border-[#165B33] hover:text-[#104426]'
              }`}
            >
              {p}
            </button>
          );
        })}

        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next Page"
          className="h-9 border border-[#D7E4DC] px-2.5 font-mono text-xs font-bold disabled:opacity-40"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

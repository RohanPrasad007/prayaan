'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

  if (totalPages <= 1 && totalItems <= pageSize) {
    return (
      <div className="flex items-center justify-between border-t border-[#D7E4DC] py-4 text-sm text-[#526A5B]">
        <span>
          {vt('md604310a789a')}{' '}
          <strong className="num-tabular text-[#112218]">{totalItems}</strong>{' '}
          {vt('m28391d3bc64e')}{' '}
          <strong className="num-tabular text-[#112218]">{totalItems}</strong>{' '}
          {vt('mb7dd4832030a')}
        </span>
      </div>
    );
  }

  const startIdx = (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers with max 5 visible items
  const pages: number[] = [];
  for (
    let i = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
    i <= Math.min(totalPages, Math.max(5, currentPage + 2));
    i++
  ) {
    pages.push(i);
  }

  return (
    <div className="flex flex-col items-center justify-between gap-4 border-t-2 border-[#D7E4DC] py-6 sm:flex-row">
      <div className="text-sm text-[#475D50]">
        {vt('md604310a789a')}{' '}
        <strong className="num-tabular text-[#112218]">
          {startIdx}–{endIdx}
        </strong>{' '}
        {vt('m28391d3bc64e')}{' '}
        <strong className="num-tabular text-[#112218]">{totalItems}</strong>{' '}
        {vt('mb7dd4832030a')}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label={vt('ma163aaa22cf7')}
          className="min-h-11 min-w-11 border border-[#D7E4DC] px-2.5 text-sm font-bold disabled:opacity-40"
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          <span className="hidden sm:inline">{vt('m73912999faf4')}</span>
        </Button>

        {pages.map((p) => {
          const isActive = p === currentPage;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-label={vt('m7cf4df6085bf', { v0: p })}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-11 min-w-11 rounded border px-2.5 text-sm font-bold transition-colors ${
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
          aria-label={vt('m6ead5dfdc11e')}
          className="min-h-11 min-w-11 border border-[#D7E4DC] px-2.5 text-sm font-bold disabled:opacity-40"
        >
          <span className="hidden sm:inline">{vt('m1ff57a29d7c9')}</span>
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

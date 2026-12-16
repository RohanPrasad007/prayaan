'use client';

import React from 'react';
import { PackageSearch, RotateCcw } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

interface CatalogueEmptyStateProps {
  onResetFilters: () => void;
  searchQuery?: string;
  hasFilters?: boolean;
}

export function CatalogueEmptyState({
  onResetFilters,
  searchQuery,
  hasFilters = true,
}: CatalogueEmptyStateProps) {
  const vt = useWorkflowMessages();

  return (
    <div className="py-8">
      <EmptyState
        icon={PackageSearch}
        title={
          searchQuery
            ? vt('mc4f09b2925e0', { v0: searchQuery })
            : hasFilters
              ? vt('m769440d93faf')
              : vt('m9f626bcdc7a5')
        }
        description={hasFilters ? vt('me5c85b2b3a67') : vt('m540eb142e82a')}
        action={
          hasFilters ? (
            <Button
              onClick={onResetFilters}
              variant="default"
              size="sm"
              className="mt-2 font-bold"
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              {vt('m86d7f02ca40a')}
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}

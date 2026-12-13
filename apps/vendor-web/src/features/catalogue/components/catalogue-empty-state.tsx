"use client";

import React from "react";
import { PackageSearch, RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

interface CatalogueEmptyStateProps {
  onResetFilters: () => void;
  searchQuery?: string;
}

export function CatalogueEmptyState({
  onResetFilters,
  searchQuery,
}: CatalogueEmptyStateProps) {
  return (
    <div className="py-8">
      <EmptyState
        icon={PackageSearch}
        title={
          searchQuery
            ? `No listings found for "${searchQuery}"`
            : "No commodities match your current filters"
        }
        description="Try relaxing your filter criteria, broadening price thresholds, or resetting mandi origins to discover live agricultural listings."
        action={
          <Button
            onClick={onResetFilters}
            variant="default"
            size="sm"
            className="mt-2 font-bold"
          >
            <RotateCcw className="w-4 h-4 mr-1.5" />
            Reset All Filters
          </Button>
        }
      />
    </div>
  );
}


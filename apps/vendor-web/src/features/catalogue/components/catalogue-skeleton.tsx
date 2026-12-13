import React from 'react';
import { Skeleton } from '@vt/ui/components/skeleton';
import {
  Card,
  CardHeader,
  CardContent,
  CardFooter,
} from '@/components/ui/card';

interface CatalogueSkeletonProps {
  count?: number;
}

export function CatalogueSkeleton({ count = 6 }: CatalogueSkeletonProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card
          key={i}
          className="flex flex-col justify-between overflow-hidden border border-[#D7E4DC] bg-white"
        >
          <CardHeader className="space-y-2 p-4 pb-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-5 w-3/4" />
              </div>
              <Skeleton className="h-5 w-16 shrink-0" />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-24" />
            </div>
          </CardHeader>

          <CardContent className="space-y-3 p-4 pt-1 pb-3">
            {/* Quantity box skeleton */}
            <div className="grid grid-cols-2 gap-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
              <div className="space-y-1">
                <Skeleton className="h-2.5 w-12" />
                <Skeleton className="h-4 w-16" />
              </div>
              <div className="space-y-1">
                <Skeleton className="h-2.5 w-14" />
                <Skeleton className="h-4 w-16" />
              </div>
            </div>

            {/* Price skeleton */}
            <div className="flex items-baseline justify-between pt-1">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-24" />
            </div>

            {/* Benchmark skeleton */}
            <div className="space-y-1.5 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-4 w-14" />
              </div>
              <div className="flex items-center justify-between">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-2.5 w-24" />
              </div>
            </div>
          </CardContent>

          <CardFooter className="gap-2 p-4 pt-0">
            <Skeleton className="h-9 flex-1" />
            <Skeleton className="h-9 w-20" />
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

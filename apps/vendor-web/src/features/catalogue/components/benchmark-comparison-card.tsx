'use client';

import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Info,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { MarketBenchmark } from '@/types/product';

interface BenchmarkComparisonCardProps {
  askingPrice: number;
  unit: string;
  benchmark?: MarketBenchmark;
}

export function BenchmarkComparisonCard({
  askingPrice,
  unit,
  benchmark,
}: BenchmarkComparisonCardProps) {
  if (!benchmark) {
    return (
      <Card className="border border-dashed border-[#D7E4DC] bg-[#F0F5F2] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0 rounded border border-[#D7E4DC] bg-[#E6F4EC] p-2 text-[#165B33]">
            <Info className="h-4 w-4" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h4 className="font-space text-sm font-bold text-[#112218]">
                No Market Benchmark Available
              </h4>
              <Badge
                variant="outline"
                className="border-[#D7E4DC] bg-white font-mono text-[10px]"
              >
                Unbenchmarked
              </Badge>
            </div>
            <p className="font-sans text-xs leading-relaxed text-[#475D50]">
              No verified market price is available for this listing. The asking
              price of{' '}
              <strong className="font-mono text-[#112218]">
                ₹{askingPrice.toLocaleString()} / {unit}
              </strong>{' '}
              is set by the seller.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const diffAmount = askingPrice - benchmark.pricePerUnit;
  const diffPercent = (diffAmount / benchmark.pricePerUnit) * 100;
  const isAbove = diffPercent > 0;
  const isBelow = diffPercent < 0;

  return (
    <Card className="shadow-earth-sm overflow-hidden border border-[#D7E4DC] bg-[#F0F5F2]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#D7E4DC] p-4 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#165B33]" />
          <CardTitle className="font-space text-sm font-bold tracking-wide text-[#112218] uppercase">
            Market Benchmark Feed
          </CardTitle>
        </div>
        <Badge
          variant="outline"
          className="border-[#165B33] bg-white font-mono text-[10px] font-bold text-[#104426] uppercase"
        >
          {benchmark.isSeeded
            ? 'Sample market benchmark'
            : 'APMC market benchmark'}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-3 p-4">
        {/* Benchmark Price and Variance */}
        <div className="flex flex-col justify-between gap-2 rounded border border-[#D7E4DC] bg-white p-3 sm:flex-row sm:items-baseline">
          <div>
            <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
              Reference Benchmark Price
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-space num-tabular text-xl font-bold text-[#112218]">
                ₹{benchmark.pricePerUnit.toLocaleString()}
              </span>
              <span className="font-mono text-xs text-[#475D50]">
                / {benchmark.unit}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[#475D50]">
              Vendor Variance:
            </span>
            <span
              className={`flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-xs font-bold ${
                isAbove
                  ? 'border-[#D97706] bg-[#FFFBEB] text-[#B45309]'
                  : isBelow
                    ? 'border-[#15803D] bg-[#F4F9F4] text-[#15803D]'
                    : 'border-gray-300 bg-gray-100 text-[#475D50]'
              }`}
            >
              {isAbove ? (
                <>
                  <TrendingUp className="h-3 w-3" /> +{diffPercent.toFixed(1)}%
                  (₹{diffAmount.toLocaleString()} over)
                </>
              ) : isBelow ? (
                <>
                  <TrendingDown className="h-3 w-3" /> {diffPercent.toFixed(1)}%
                  (₹{Math.abs(diffAmount).toLocaleString()} under)
                </>
              ) : (
                'At Par with Mandi'
              )}
            </span>
          </div>
        </div>

        {/* Source metadata */}
        <div className="grid grid-cols-1 gap-2 pt-1 font-mono text-xs text-[#475D50] sm:grid-cols-3">
          <div>
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Source Mandi
            </span>
            <span className="block truncate font-bold text-[#112218]">
              {benchmark.marketLocation}
            </span>
          </div>
          <div>
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Reporting Agency
            </span>
            <span className="block truncate font-bold text-[#112218]">
              {benchmark.source}
            </span>
          </div>
          <div>
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Feed Timestamp
            </span>
            <span className="block font-bold text-[#112218]">
              {benchmark.date}
            </span>
          </div>
        </div>

        <p className="border-t border-[#D7E4DC] pt-2 text-[11px] text-[#526A5B] italic">
          Note: Asking price is determined independently by the supplier and is
          displayed separately from government mandi bulletin benchmarks.
        </p>
      </CardContent>
    </Card>
  );
}

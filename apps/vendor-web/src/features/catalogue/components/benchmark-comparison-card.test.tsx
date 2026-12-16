import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { BenchmarkComparisonCard } from './benchmark-comparison-card';
it('keeps unlike-unit reference prices and source/date separate without a fake percentage', () => {
  render(
    <BenchmarkComparisonCard
      askingPrice={10}
      unit="KG"
      benchmark={{
        pricePerUnit: 500,
        unit: 'Bag',
        source: 'QA source',
        marketLocation: 'Surat',
        date: '2026-12-14',
        isSeeded: true,
      }}
    />,
  );
  expect(screen.getByText('₹10 / KG')).toBeInTheDocument();
  expect(screen.getByText('₹500 / Bag')).toBeInTheDocument();
  expect(screen.getByText('QA source')).toBeInTheDocument();
  expect(screen.getByText('2026-12-14')).toBeInTheDocument();
  expect(screen.queryByText(/%/)).not.toBeInTheDocument();
});

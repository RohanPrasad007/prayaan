import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { FreightPriceSummary } from './FreightPriceSummary';
import { mapTransportRequestFromDb } from '@/api/mappers/transportRequest.mapper';
afterEach(cleanup);
it.each(['ACCEPTED', 'INDICATIVE', 'STALE', 'UNAVAILABLE'] as const)(
  'shows truthful %s freight and pricing navigation',
  (freight_status) => {
    const request = mapTransportRequestFromDb({
      id: 'request',
      consignment_id: 'cargo',
      created_at: '2026-12-11T00:00:00Z',
      freight_status,
      freight_amount_minor: '101',
      freight_estimate: { amount_minor: '101', source: 'PLATFORM_TARIFF' },
    });
    render(<FreightPriceSummary request={request} />);
    expect(screen.getByText(freight_status)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View VT freight pricing' }),
    ).toHaveAttribute('href', '/quotes');
    expect(screen.getByTestId('estimate-total-amount')).toHaveTextContent(
      ['STALE', 'UNAVAILABLE'].includes(freight_status)
        ? 'Amount unavailable'
        : '₹1.01',
    );
    if (freight_status === 'ACCEPTED')
      expect(
        screen.getByText(/not confirmation of payment/),
      ).toBeInTheDocument();
    if (freight_status === 'INDICATIVE')
      expect(
        screen.getByText(/Buyer acceptance is required/),
      ).toBeInTheDocument();
  },
);

import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { expect, it, vi, beforeEach, afterEach } from 'vitest';
vi.mock('@/api/client/httpClient', () => ({ httpClient: { get: vi.fn() } }));
import { httpClient } from '@/api/client/httpClient';
import QuotesPage from './page';
const tariff = {
  tiers: [
    {
      id: 'LARGE',
      weightKg: 19000,
      volumeM3: 58,
      rateMinorPerKm: 6000,
      minimumMinor: 40000,
    },
  ],
};
beforeEach(() => vi.mocked(httpClient.get).mockReset());
afterEach(cleanup);
it('directs Fleet to fixed job prices without a price/bid form and displays published capacity/rates', async () => {
  vi.mocked(httpClient.get).mockResolvedValue(tariff);
  render(<QuotesPage />);
  expect(
    screen.getByRole('heading', { name: 'VT freight prices' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'View jobs and calculated prices' }),
  ).toHaveAttribute('href', '/transport-requests');
  expect(
    screen.getByRole('link', { name: 'Carrier bank payments' }),
  ).toHaveAttribute('href', '/freight-payments');
  expect(
    screen.queryByRole('button', { name: 'Submit carrier quote' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Price in rupees')).not.toBeInTheDocument();
  expect(
    await screen.findByRole('rowheader', { name: 'LARGE' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('columnheader', { name: 'Weight (kg)' }),
  ).toBeInTheDocument();
  expect(screen.getByText('₹60.00')).toBeInTheDocument();
  expect(screen.getByText('₹400.00')).toBeInTheDocument();
  expect(
    screen.getByText(
      /accepted amount is authoritative even if published rates change later/,
    ),
  ).toBeInTheDocument();
  expect(httpClient.get).toHaveBeenCalledTimes(1);
});
it('shows loading then a retryable failure without fabricated tariff rows', async () => {
  let reject!: (reason: Error) => void;
  vi.mocked(httpClient.get).mockImplementationOnce(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  render(<QuotesPage />);
  expect(screen.getByRole('status')).toHaveTextContent(
    'Loading published tariff',
  );
  expect(screen.getByRole('button', { name: 'Refresh tariff' })).toBeDisabled();
  reject(new Error('Offline'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Published tariff is unavailable',
  );
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  vi.mocked(httpClient.get).mockResolvedValue(tariff);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh tariff' }));
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(httpClient.get).toHaveBeenCalledTimes(2);
});
it.each([
  null,
  { tiers: [] },
  { tiers: [{ ...tariff.tiers[0], weightKg: null }] },
  { tiers: [{ ...tariff.tiers[0], minimumMinor: 'bad' }] },
])('rejects malformed/unavailable tariff %j', async (value) => {
  vi.mocked(httpClient.get).mockResolvedValue(value);
  render(<QuotesPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'no rate has been assumed',
  );
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
it('keeps the last table explicitly stale on failed refresh, with no accepted-price write', async () => {
  vi.mocked(httpClient.get)
    .mockResolvedValueOnce(tariff)
    .mockRejectedValueOnce(new Error('Offline'));
  render(<QuotesPage />);
  await screen.findByRole('table');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh tariff' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'last loaded snapshot, not a fresh quote',
  );
  expect(screen.getByText('₹60.00')).toBeInTheDocument();
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Refresh tariff' }),
    ).toBeEnabled(),
  );
  expect(vi.mocked(httpClient.get).mock.calls.map(([path]) => path)).toEqual([
    '/api/v1/freight-tariff',
    '/api/v1/freight-tariff',
  ]);
});

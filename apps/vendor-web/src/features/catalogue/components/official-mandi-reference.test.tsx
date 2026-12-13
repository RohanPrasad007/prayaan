import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { OfficialMandiReference } from './official-mandi-reference';

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const props = {
  commodityId: '550e8400-e29b-41d4-a716-446655440001',
  state: 'Madhya Pradesh',
  unit: 'Quintal',
  userId: 'user-a',
  businessId: 'business-a',
};

function renderReference() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <OfficialMandiReference {...props} />
    </QueryClientProvider>,
  );
}

it('shows reviewed current min, modal and max with provenance and unit', async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    headers: new Headers(),
    json: async () => ({
      source: 'AGMARKNET_DATA_GOV_IN',
      sourceMode: 'LIVE',
      status: 'AVAILABLE',
      fetchedAt: '2026-12-09T10:00:00.000Z',
      data: [
        {
          market: 'Sagar APMC',
          variety: 'Wheat',
          grade: 'FAQ',
          arrivalDate: '09/12/2026',
          freshness: 'CURRENT',
          unitCode: 'QUINTAL',
          minPriceMinorPerUnit: 240000,
          modalPriceMinorPerUnit: 241000,
          maxPriceMinorPerUnit: 250000,
        },
      ],
    }),
  });
  globalThis.fetch = fetchMock;
  renderReference();
  expect(await screen.findByText(/Sagar APMC/)).toBeInTheDocument();
  expect(screen.getByText(/Live response/)).toBeInTheDocument();
  expect(screen.getByText(/Reported 09\/12\/2026/)).toBeInTheDocument();
  expect(
    screen.getByText(/Min ₹2,400.*Modal ₹2,410.*Max ₹2,500.*Quintal/),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Dataset' })).toHaveAttribute(
    'href',
    'https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity',
  );
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining('unitCode=QUINTAL'),
    expect.objectContaining({ credentials: 'include' }),
  );
});

it('does not present stale snapshots as live', async () => {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    headers: new Headers(),
    json: async () => ({
      source: 'AGMARKNET_DATA_GOV_IN',
      sourceMode: 'SNAPSHOT',
      status: 'STALE',
      data: [
        {
          market: 'Sagar APMC',
          variety: 'Wheat',
          arrivalDate: '01/11/2026',
          freshness: 'STALE',
          unitCode: 'QUINTAL',
          minPriceMinorPerUnit: 100000,
          modalPriceMinorPerUnit: 110000,
          maxPriceMinorPerUnit: 120000,
        },
      ],
    }),
  });
  renderReference();
  expect(await screen.findByText(/Saved observation/)).toBeInTheDocument();
  expect(screen.queryByText(/Live response/)).not.toBeInTheDocument();
});

it('does not fetch without a reviewed commodity or state', () => {
  const fetchMock = vi.fn();
  globalThis.fetch = fetchMock;
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <OfficialMandiReference {...props} state={undefined} />
    </QueryClientProvider>,
  );
  expect(
    screen.getByText(/No reviewed official price reference/),
  ).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each(['UNMAPPED', 'NO_DATA', 'UNAVAILABLE'] as const)(
  'shows the explicit %s state without inventing a price and permits refresh',
  async (status) => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      json: async () => ({
        source: 'AGMARKNET_DATA_GOV_IN',
        sourceMode: status === 'NO_DATA' ? 'LIVE' : 'UNAVAILABLE',
        status,
        data: [],
        fetchedAt: null,
      }),
    });
    renderReference();
    const expected =
      status === 'UNMAPPED'
        ? 'A commodity and state mapping is required.'
        : status === 'NO_DATA'
          ? 'The reviewed mapping has no matching reported observation.'
          : 'The provider and usable saved observations are unavailable.';
    expect(
      await screen.findByText(new RegExp(expected.replace(/[.]/g, '\\.'))),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Min ₹/)).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Refresh official reference' }),
    ).toBeEnabled();
  },
);
it('keeps UNKNOWN freshness and a saved observation out of the current/live label', async () => {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    headers: new Headers(),
    json: async () => ({
      source: 'AGMARKNET_DATA_GOV_IN',
      sourceMode: 'SNAPSHOT',
      status: 'AVAILABLE',
      data: [
        {
          market: 'Test mandi',
          variety: 'Wheat',
          arrivalDate: '01/12/2026',
          freshness: 'UNKNOWN',
          unitCode: 'QUINTAL',
          minPriceMinorPerUnit: 200000,
          modalPriceMinorPerUnit: 230000,
          maxPriceMinorPerUnit: 250000,
        },
      ],
      fetchedAt: null,
    }),
  });
  renderReference();
  expect(await screen.findByText(/Unknown freshness/)).toBeInTheDocument();
  expect(screen.getByText(/Saved observation/)).toHaveTextContent(
    'Stale or unconfirmed reference',
  );
  expect(screen.queryByText(/Current reference/)).not.toBeInTheDocument();
});
it.each([
  { unit: 'Kilogram', code: 'KG', minor: 2300, display: 'Modal ₹23.00' },
  {
    unit: 'Quintal',
    code: 'QUINTAL',
    minor: 230000,
    display: 'Modal ₹2,300.00',
  },
])(
  'requests the exact $code conversion and displays server-converted paise without changing trade terms',
  async ({ unit, code, minor, display }) => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      json: async () => ({
        source: 'AGMARKNET_DATA_GOV_IN',
        sourceMode: 'CACHE',
        status: 'AVAILABLE',
        fetchedAt: '2026-12-11T00:00:00Z',
        data: [
          {
            market: 'Test mandi',
            variety: 'Wheat',
            arrivalDate: '11/12/2026',
            freshness: 'CURRENT',
            unitCode: code,
            minPriceMinorPerUnit: minor - 100,
            modalPriceMinorPerUnit: minor,
            maxPriceMinorPerUnit: minor + 100,
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock;
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <OfficialMandiReference {...props} unit={unit} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(new RegExp(display))).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`unitCode=${code}&limit=50`),
      expect.anything(),
    );
    expect(screen.getByText(/Cached response/)).toBeInTheDocument();
  },
);
it('rejects mismatched-unit or malformed provider rows and recovers through an explicit retry', async () => {
  const body = {
    source: 'AGMARKNET_DATA_GOV_IN',
    sourceMode: 'LIVE',
    status: 'AVAILABLE',
    data: [
      {
        market: 'Test mandi',
        variety: 'Wheat',
        arrivalDate: '11/12/2026',
        freshness: 'CURRENT',
        unitCode: 'KG',
        minPriceMinorPerUnit: 2300,
        modalPriceMinorPerUnit: 2400,
        maxPriceMinorPerUnit: 2500,
      },
    ],
  };
  globalThis.fetch = vi.fn().mockImplementation(async () => ({
    ok: true,
    headers: new Headers(),
    json: async () => body,
  }));
  renderReference();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'unavailable right now',
  );
  expect(screen.queryByText(/Min ₹/)).not.toBeInTheDocument();
  body.data[0].unitCode = 'QUINTAL';
  fireEvent.click(
    screen.getByRole('button', { name: 'Retry official reference' }),
  );
  expect(await screen.findByText(/Test mandi/)).toBeInTheDocument();
});

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TradeMandiReference } from './trade-mandi-reference';
const m = vi.hoisted(() => ({
  viewer: 'viewer',
  status: 'authenticated',
  business: 'buyer',
  getProductById: vi.fn(),
  fetch: vi.fn(),
  reference: vi.fn(),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: m.viewer }, status: m.status }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: m.business }),
}));
vi.mock('@/services/api/catalogue-api.service', () => ({
  catalogueApiService: { getProductById: m.getProductById },
}));
vi.mock('@/lib/api-client', () => ({ vtFetch: m.fetch }));
vi.mock('./official-mandi-reference', () => ({
  OfficialMandiReference: (p: {
    commodityId: string;
    state: string;
    unit: string;
  }) => {
    m.reference(p);
    return (
      <p>
        Loaded {p.commodityId} {p.state} {p.unit}
      </p>
    );
  },
}));
const commodity = '550e8400-e29b-41d4-a716-446655440001',
  other = '550e8400-e29b-41d4-a716-446655440002';
function mount(
  props: { contextId: string; unit: string; lotId?: string } = {
    contextId: 'rfq',
    unit: 'KG',
  },
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <TradeMandiReference {...props} />
      </QueryClientProvider>,
    ),
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  m.viewer = 'viewer';
  m.status = 'authenticated';
  m.business = 'buyer';
  m.fetch.mockResolvedValue({
    data: [
      { id: commodity, name: 'Wheat', category_name: 'Grains' },
      { id: other, name: 'Wheat', category_name: 'Reviewed other class' },
    ],
  });
  m.getProductById.mockResolvedValue({
    commodityId: commodity,
    originState: 'Madhya Pradesh',
  });
});
afterEach(cleanup);
it('requires explicit canonical commodity and reference state for a free-text RFQ and never matches a name automatically', async () => {
  mount();
  const select = await screen.findByLabelText(
    'Reference commodity (explicit VT selection)',
  );
  await waitFor(() => expect(select).toBeEnabled());
  expect(select).toHaveValue('');
  expect(m.reference).not.toHaveBeenCalled();
  expect(
    screen.getByRole('button', { name: 'Load reference for this trade unit' }),
  ).toBeDisabled();
  fireEvent.change(select, { target: { value: other } });
  fireEvent.change(screen.getByLabelText('Reference market state'), {
    target: { value: 'Madhya Pradesh' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Load reference for this trade unit' }),
  );
  expect(m.reference).toHaveBeenLastCalledWith(
    expect.objectContaining({
      commodityId: other,
      state: 'Madhya Pradesh',
      unit: 'KG',
      userId: 'viewer',
      businessId: 'buyer',
    }),
  );
  expect(m.getProductById).not.toHaveBeenCalled();
});
it('uses the actual linked lot identity/origin state and waits for explicit loading to avoid automatic provider requests', async () => {
  mount({ contextId: 'offer', unit: 'Quintal', lotId: 'actual-lot' });
  await screen.findByText(/Listing commodity reference: 550e/);
  expect(m.getProductById).toHaveBeenCalledWith('actual-lot');
  expect(screen.getByLabelText('Reference market state')).toHaveValue(
    'Madhya Pradesh',
  );
  expect(m.reference).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Load reference for this trade unit' }),
  );
  expect(m.reference).toHaveBeenLastCalledWith(
    expect.objectContaining({
      commodityId: commodity,
      state: 'Madhya Pradesh',
      unit: 'Quintal',
    }),
  );
  fireEvent.change(screen.getByLabelText('Reference market state'), {
    target: { value: 'Gujarat' },
  });
  expect(screen.queryByText(/^Loaded /)).not.toBeInTheDocument();
});
it('never converts bags or litres into commodity mass without an approved conversion', async () => {
  mount({ contextId: 'rfq', unit: 'Bag' });
  await screen.findByLabelText('Reference commodity (explicit VT selection)');
  fireEvent.change(
    screen.getByLabelText('Reference commodity (explicit VT selection)'),
    { target: { value: commodity } },
  );
  fireEvent.change(screen.getByLabelText('Reference market state'), {
    target: { value: 'Madhya Pradesh' },
  });
  expect(
    screen.getByRole('button', { name: 'Load reference for this trade unit' }),
  ).toBeDisabled();
  expect(
    screen.getByText(/No pack-to-weight conversion is inferred/),
  ).toBeInTheDocument();
  expect(m.reference).not.toHaveBeenCalled();
});
it('clears applied comparison and drafts on selected business change', async () => {
  const { client, rerender } = mount();
  const select = await screen.findByLabelText(
    'Reference commodity (explicit VT selection)',
  );
  await waitFor(() => expect(select).toBeEnabled());
  fireEvent.change(select, { target: { value: commodity } });
  fireEvent.change(screen.getByLabelText('Reference market state'), {
    target: { value: 'Madhya Pradesh' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Load reference for this trade unit' }),
  );
  expect(screen.getByText(/^Loaded /)).toBeInTheDocument();
  m.business = 'seller';
  rerender(
    <QueryClientProvider client={client}>
      <TradeMandiReference contextId="rfq" unit="KG" />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(
      screen.getByLabelText('Reference commodity (explicit VT selection)'),
    ).toHaveValue(''),
  );
  expect(screen.queryByText(/^Loaded /)).not.toBeInTheDocument();
  expect(screen.getByLabelText('Reference market state')).toHaveValue('');
});
it('does not query with a stale user after expiry or no selected business', () => {
  m.status = 'expired';
  const { client, rerender } = mount();
  expect(m.fetch).not.toHaveBeenCalled();
  m.status = 'authenticated';
  m.business = '';
  rerender(
    <QueryClientProvider client={client}>
      <TradeMandiReference contextId="rfq" unit="KG" />
    </QueryClientProvider>,
  );
  expect(m.fetch).not.toHaveBeenCalled();
  expect(screen.getByText(/Sign in and select/)).toBeInTheDocument();
});
it('keeps a failed listing/commodity lookup visible rather than guessing a title mapping', async () => {
  m.getProductById.mockRejectedValue(Error('Schema unavailable'));
  mount({ contextId: 'offer', unit: 'KG', lotId: 'known-lot' });
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Listing reference context unavailable',
  );
  expect(
    screen.getByRole('button', { name: 'Load reference for this trade unit' }),
  ).toBeDisabled();
  expect(m.reference).not.toHaveBeenCalled();
  m.getProductById.mockResolvedValue({
    commodityId: commodity,
    originState: 'Madhya Pradesh',
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Retry listing context' }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', {
        name: 'Load reference for this trade unit',
      }),
    ).toBeEnabled(),
  );
});
it('does not submit the enclosing trade form when loading a reference or pressing Enter in its state field', async () => {
  const submit = vi.fn((e: { preventDefault: () => void }) =>
    e.preventDefault(),
  );
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <form onSubmit={submit}>
        <TradeMandiReference
          contextId="draft"
          unit="KG"
          commodityId={commodity}
          defaultState="Madhya Pradesh"
        />
      </form>
    </QueryClientProvider>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Load reference for this trade unit' }),
  );
  expect(submit).not.toHaveBeenCalled();
  expect(m.reference).toHaveBeenCalled();
  expect(
    fireEvent.keyDown(screen.getByLabelText('Reference market state'), {
      key: 'Enter',
      code: 'Enter',
    }),
  ).toBe(false);
});

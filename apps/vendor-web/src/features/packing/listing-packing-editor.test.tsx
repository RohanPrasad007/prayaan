import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { ListingPackingEditor } from './listing-packing-editor';
import type { ProductListing } from '@/types/product';
const mocks = vi.hoisted(() => ({ fetch: vi.fn(), business: 'seller-a' }));
vi.mock('@/lib/api-client', () => ({ vtFetch: mocks.fetch }));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: mocks.business }),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mocks.business = 'seller-a';
});
const profile = {
  id: 'p-a',
  seller_business_id: 'seller-a',
  sale_unit_code: 'KG',
  name: 'Measured bag',
  current_version: 2,
  units_per_pack: '50',
};
const lot = {
  id: 'lot-a',
  seller_business_id: 'seller-a',
  unit_code: 'KG',
  version: 7,
  status: 'PUBLISHED',
  packing_profiles: [],
};
const product = { id: 'lot-a', sellerId: 'seller-a' } as ProductListing;
const pinned = {
  profileId: 'p-a',
  profileVersion: 1,
  isDefault: true,
  archived: false,
  saleUnitCode: 'KG',
  name: 'Measured bag',
  declaration: {
    unitsPerPack: '50',
    packageType: 'bag',
    lengthMm: 8000,
    widthMm: 5000,
    heightMm: 2500,
    grossWeightGrams: 51000,
    stackable: true,
  },
};
function show() {
  const onSaved = vi.fn(),
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = () => (
    <QueryClientProvider client={client}>
      <ListingPackingEditor product={product} onSaved={onSaved} />
    </QueryClientProvider>
  );
  const view = render(ui());
  return { ...view, onSaved, ui, client };
}
it('shows the pinned and corrected versions and applies a correction without unchecking or losing the default', async () => {
  const current = {
    ...profile,
    length_mm: 800,
    width_mm: 500,
    height_mm: 250,
    gross_weight_grams: 51000,
  };
  mocks.fetch.mockImplementation(async (path, opts) => {
    if (opts?.method === 'PATCH')
      return {
        data: {
          ...lot,
          version: 8,
          packing_profiles: [{ ...pinned, profileVersion: 2 }],
        },
      };
    return {
      data: path.includes('/packing/profiles')
        ? [current]
        : { ...lot, packing_profiles: [pinned] },
    };
  });
  const { onSaved, client } = show();
  await waitFor(() =>
    expect(client.getQueryData(['seller-packing-library', 'seller-a'])).toEqual(
      [current],
    ),
  );
  await screen.findByRole('button', { name: 'Use version 2 for this listing' });
  expect(screen.getByText(/Currently linked declaration/)).toHaveTextContent(
    '8000 × 5000 × 2500 mm',
  );
  expect(screen.getByText(/Library version 2:/)).toHaveTextContent(
    '800 × 500 × 250 mm',
  );
  expect(
    screen.getByRole('button', { name: 'Save listing packing' }),
  ).toBeDisabled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Use version 2 for this listing' }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Save listing packing' }),
    ).toBeEnabled(),
  );
  expect(mocks.fetch.mock.calls.some(([, o]) => o?.method === 'PATCH')).toBe(
    false,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save listing packing' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/lots/lot-a', {
    method: 'PATCH',
    body: JSON.stringify({
      expectedVersion: 7,
      packingProfiles: [
        { profileId: 'p-a', profileVersion: 2, isDefault: true },
      ],
    }),
  });
});
it('repairs a legacy listing using fresh server revision and explicit linked default, preserving booked snapshots', async () => {
  mocks.fetch.mockImplementation(async (path, opts) =>
    opts?.method === 'PATCH'
      ? {
          data: {
            ...lot,
            version: 8,
            packing_profiles: [
              { profileId: 'p-a', profileVersion: 2, isDefault: true },
            ],
          },
        }
      : { data: path.includes('/packing/profiles') ? [profile] : lot },
  );
  const { onSaved } = show();
  fireEvent.click(await screen.findByLabelText(/Measured bag/));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Save listing packing' }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save listing packing' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/lots/lot-a', {
    method: 'PATCH',
    body: JSON.stringify({
      expectedVersion: 7,
      packingProfiles: [
        { profileId: 'p-a', profileVersion: 2, isDefault: true },
      ],
    }),
  });
  expect(
    await screen.findByText(
      /Existing booked consignment snapshots remain unchanged/,
    ),
  ).toBeInTheDocument();
});
it('surfaces a stale version without claiming a save, and denies edits after business switch', async () => {
  mocks.fetch.mockImplementation(async (path, opts) => {
    if (opts?.method === 'PATCH')
      throw Error('Listing version changed; reload');
    return { data: path.includes('/packing/profiles') ? [profile] : lot };
  });
  const { onSaved, rerender, ui } = show();
  fireEvent.click(await screen.findByLabelText(/Measured bag/));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Save listing packing' }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save listing packing' }));
  expect(
    await screen.findByText(/Listing version changed/),
  ).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
  const before = mocks.fetch.mock.calls.length;
  mocks.business = 'seller-b';
  rerender(ui());
  expect(screen.getByRole('alert')).toHaveTextContent('Select this listing');
  expect(mocks.fetch).toHaveBeenCalledTimes(before);
});
it('does not silently rebase an unsaved packing replacement onto a background-updated listing revision', async () => {
  mocks.fetch.mockImplementation(async (path) => ({
    data: path.includes('/packing/profiles') ? [profile] : lot,
  }));
  const { client, onSaved } = show();
  fireEvent.click(await screen.findByLabelText(/Measured bag/));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Save listing packing' }),
    ).toBeEnabled(),
  );
  await act(async () => {
    client.setQueryData(['listing-packing', 'seller-a', 'lot-a'], {
      ...lot,
      version: 8,
    });
  });
  expect(
    await screen.findByText(/Listing changed while you were editing/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save listing packing' }),
  ).toBeDisabled();
  expect(onSaved).not.toHaveBeenCalled();
  expect(mocks.fetch.mock.calls.some(([, o]) => o?.method === 'PATCH')).toBe(
    false,
  );
});

it('does not refresh the newly selected workspace after an old listing save completes', async () => {
  let resolve!: (value: unknown) => void;
  mocks.fetch.mockImplementation(async (path, options) =>
    options?.method === 'PATCH'
      ? new Promise((done) => {
          resolve = done;
        })
      : { data: path.includes('/packing/profiles') ? [profile] : lot },
  );
  const view = show();
  fireEvent.click(await screen.findByLabelText(/Measured bag/));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Save listing packing' }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save listing packing' }));
  await waitFor(() => expect(resolve).toBeTypeOf('function'));
  mocks.business = 'seller-b';
  view.rerender(view.ui());
  await act(async () => resolve({ data: { ...lot, version: 8 } }));
  expect(view.onSaved).not.toHaveBeenCalled();
  expect(
    view.client.getQueryData(['listing-packing', 'seller-a', 'lot-a']),
  ).toEqual(lot);
});

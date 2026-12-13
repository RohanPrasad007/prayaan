import { useState } from 'react';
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
import type { VendorLotPackingSelection } from '@vt/api-contract';
import { ListingPackingFields } from './listing-packing-fields';
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ vtFetch: mocks.fetch }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const library = [
  {
    id: 'a',
    seller_business_id: 'seller-a',
    sale_unit_code: 'KG',
    name: 'Large bag',
    current_version: 2,
    units_per_pack: '50',
  },
  {
    id: 'b',
    seller_business_id: 'seller-a',
    sale_unit_code: 'KG',
    name: 'Small bag',
    current_version: 1,
    units_per_pack: '25',
  },
  {
    id: 'unit',
    seller_business_id: 'seller-a',
    sale_unit_code: 'PIECE',
    name: 'Other unit',
    current_version: 1,
    units_per_pack: '1',
  },
  {
    id: 'foreign',
    seller_business_id: 'seller-b',
    sale_unit_code: 'KG',
    name: 'Other business',
    current_version: 1,
    units_per_pack: '50',
  },
];
function Show() {
  const [value, onChange] = useState<readonly VendorLotPackingSelection[]>([]),
    [valid, setValid] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        throw Error('Profile action must not submit listing form');
      }}
    >
      <input aria-label="Listing title" defaultValue="Original listing" />
      <ListingPackingFields
        businessId="seller-a"
        unit="KG"
        value={value}
        onChange={onChange}
        onValidityChange={setValid}
      />
      <output aria-label="Selection">{JSON.stringify(value)}</output>
      <output aria-label="Valid">{String(valid)}</output>
    </form>
  );
}
function show() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Show />
    </QueryClientProvider>,
  );
}
it('offers only current seller/unit profiles, keeps a single explicit default and remaps default when removed', async () => {
  mocks.fetch.mockResolvedValue({ data: library });
  show();
  const large = await screen.findByLabelText(/Large bag · version 2/),
    small = screen.getByLabelText(/Small bag · version 1/);
  expect(screen.queryByText(/Other unit/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Other business/)).not.toBeInTheDocument();
  expect(screen.getByLabelText('Valid')).toHaveTextContent('false');
  fireEvent.click(large);
  fireEvent.click(small);
  fireEvent.change(screen.getByLabelText('Default packing profile'), {
    target: { value: 'b' },
  });
  expect(JSON.parse(screen.getByLabelText('Selection').textContent!)).toEqual([
    { profileId: 'a', profileVersion: 2, isDefault: false },
    { profileId: 'b', profileVersion: 1, isDefault: true },
  ]);
  fireEvent.click(small);
  expect(JSON.parse(screen.getByLabelText('Selection').textContent!)).toEqual([
    { profileId: 'a', profileVersion: 2, isDefault: true },
  ]);
  await waitFor(() =>
    expect(screen.getByLabelText('Valid')).toHaveTextContent('true'),
  );
});
it('creates inline with explicit metric units, preserves decimal strings and attaches the actual returned version without nested form submission', async () => {
  mocks.fetch.mockImplementation(async (_path, opts) =>
    opts?.method === 'POST'
      ? {
          data: {
            id: 'new',
            seller_business_id: 'seller-a',
            sale_unit_code: 'KG',
            name: 'Measured crate',
            current_version: 1,
          },
        }
      : {
          data: mocks.fetch.mock.calls.some(([, o]) => o?.method === 'POST')
            ? [
                ...library,
                {
                  ...library[0],
                  id: 'new',
                  current_version: 1,
                  name: 'Measured crate',
                },
              ]
            : library,
        },
  );
  show();
  await screen.findByLabelText(/Large bag/);
  fireEvent.click(
    screen.getByText('Create a packing profile for this listing'),
  );
  for (const [label, value] of [
    ['Profile name', 'Measured crate'],
    ['Outer package type', 'crate'],
    ['Sale units per pack (KG)', '12.5'],
    ['Outer length', '0.8'],
    ['Outer width', '0.5'],
    ['Outer height', '0.25'],
    ['Gross weight per full pack', '13.25'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.change(screen.getByLabelText('Dimension unit'), {
    target: { value: 'm' },
  });
  fireEvent.change(screen.getByLabelText('Weight unit'), {
    target: { value: 'kg' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Create packing profile' }),
  );
  await screen.findByText(/Profile saved to your business library/);
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/packing/profiles', {
    method: 'POST',
    body: JSON.stringify({
      sellerBusinessId: 'seller-a',
      saleUnitCode: 'KG',
      name: 'Measured crate',
      declaration: {
        packageType: 'crate',
        unitsPerPack: '12.5',
        length: '0.8',
        width: '0.5',
        height: '0.25',
        dimensionUnit: 'm',
        grossWeight: '13.25',
        weightUnit: 'kg',
        stackable: false,
      },
    }),
  });
  expect(JSON.parse(screen.getByLabelText('Selection').textContent!)).toEqual([
    { profileId: 'new', profileVersion: 1, isDefault: true },
  ]);
  expect(screen.getByLabelText('Valid')).toHaveTextContent('true');
});
it('rejects empty physical declarations locally and preserves measurements on server conversion rejection', async () => {
  mocks.fetch.mockImplementation(async (_path, opts) => {
    if (opts?.method === 'POST')
      throw Error('Dimensions must convert exactly to millimetres');
    return { data: library };
  });
  show();
  await screen.findByLabelText(/Large bag/);
  fireEvent.click(
    screen.getByText('Create a packing profile for this listing'),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Create packing profile' }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Outer length')).toHaveAttribute(
      'aria-invalid',
      'true',
    ),
  );
  expect(mocks.fetch.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(
    false,
  );
  for (const [label, value] of [
    ['Profile name', 'Bad size'],
    ['Outer package type', 'bag'],
    ['Sale units per pack (KG)', '50'],
    ['Outer length', '0.01'],
    ['Outer width', '50'],
    ['Outer height', '25'],
    ['Gross weight per full pack', '51'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(
    screen.getByRole('button', { name: 'Create packing profile' }),
  );
  expect(
    await screen.findByText(/Dimensions must convert exactly/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Outer length')).toHaveValue('0.01');
  expect(screen.getByLabelText('Selection')).toHaveTextContent('[]');
});

const measured = {
  ...library[0],
  package_type: 'bag',
  length_mm: 800,
  width_mm: 500,
  height_mm: 250,
  gross_weight_grams: 51000,
  stackable: true,
  max_stack_height_mm: 1500,
};
it('does not add an extra display package because of fractional sale-unit floating point division', async () => {
  mocks.fetch.mockResolvedValue({
    data: [{ ...measured, units_per_pack: '0.0100' }],
  });
  show();
  fireEvent.click(await screen.findByLabelText(/Large bag · version 2/));
  fireEvent.change(screen.getByLabelText('Preview quantity (KG)'), {
    target: { value: '0.07' },
  });
  expect(screen.getByText(/Version 2: 7 outer packages/)).toBeInTheDocument();
});
it('reviews sale units, normalized dimensions and full-pack estimates without silently rescaling suspicious input', async () => {
  mocks.fetch.mockResolvedValue({ data: [measured] });
  show();
  fireEvent.click(await screen.findByLabelText(/Large bag · version 2/));
  fireEvent.change(screen.getByLabelText('Preview quantity (KG)'), {
    target: { value: '1000' },
  });
  expect(screen.getByText(/Version 2: 20 outer packages/)).toHaveTextContent(
    '2 m³ · 1,020 kg gross allowance',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Revise Large bag' }));
  fireEvent.change(screen.getByLabelText('Dimension unit'), {
    target: { value: 'cm' },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('3 metres or longer');
  expect(screen.getByLabelText('Outer length')).toHaveValue('800');
  for (const [label, value] of [
    ['Outer length', '80'],
    ['Outer width', '50'],
    ['Outer height', '25'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  expect(screen.getByText(/Review normalized outer size/)).toHaveTextContent(
    '800 × 500 × 250 mm (80 × 50 × 25 cm)',
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(
    mocks.fetch.mock.calls.some(([, options]) => options?.method === 'PUT'),
  ).toBe(false);
});
it('revises an immutable profile with expected version and preserves stack constraints without silently relinking', async () => {
  let current = measured;
  mocks.fetch.mockImplementation(async (_path, opts) => {
    if (opts?.method === 'PUT') {
      current = { ...measured, current_version: 3 };
      return { data: current };
    }
    return { data: [current] };
  });
  show();
  fireEvent.click(await screen.findByLabelText(/Large bag · version 2/));
  fireEvent.change(screen.getByLabelText('Listing title'), {
    target: { value: 'Keep unsaved listing title' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Revise Large bag' }));
  expect(screen.getByLabelText('Outer length')).toHaveValue('800');
  expect(
    screen.getByLabelText(
      'Maximum stack height (optional, selected dimension unit)',
    ),
  ).toHaveValue('1500');
  fireEvent.click(
    screen.getByRole('button', { name: 'Save new profile version' }),
  );
  await screen.findByText(/New profile version saved/);
  expect(screen.getByLabelText('Listing title')).toHaveValue(
    'Keep unsaved listing title',
  );
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/packing/profiles/a', {
    method: 'PUT',
    body: JSON.stringify({
      expectedVersion: 2,
      name: 'Large bag',
      declaration: {
        packageType: 'bag',
        unitsPerPack: '50',
        length: '800',
        width: '500',
        height: '250',
        dimensionUnit: 'mm',
        grossWeight: '51000',
        weightUnit: 'g',
        stackable: true,
        maxStackHeight: '1500',
      },
    }),
  });
  expect(
    JSON.parse(screen.getByLabelText('Selection').textContent!)[0]
      .profileVersion,
  ).toBe(2);
  await waitFor(() =>
    expect(screen.getByLabelText('Valid')).toHaveTextContent('false'),
  );
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Use version 3 for this listing',
    }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Valid')).toHaveTextContent('true'),
  );
  expect(
    JSON.parse(screen.getByLabelText('Selection').textContent!)[0]
      .profileVersion,
  ).toBe(3);
});

it('requires explicit archive confirmation and keeps old listing links invalid until deliberately removed', async () => {
  let archived = false;
  mocks.fetch.mockImplementation(async (_path, opts) => {
    if (opts?.method === 'DELETE') {
      archived = true;
      return {};
    }
    return { data: archived ? [] : [measured] };
  });
  show();
  fireEvent.click(await screen.findByLabelText(/Large bag · version 2/));
  fireEvent.click(screen.getByRole('button', { name: 'Archive Large bag' }));
  expect(mocks.fetch.mock.calls.some(([, o]) => o?.method === 'DELETE')).toBe(
    false,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm archive profile' }),
  );
  await screen.findByText(/Profile archived/);
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/packing/profiles/a', {
    method: 'DELETE',
  });
  expect(screen.getByLabelText('Selection')).toHaveTextContent(
    '"profileVersion":2',
  );
  expect(screen.getByLabelText('Valid')).toHaveTextContent('false');
  expect(
    screen.getByRole('button', { name: 'Remove unavailable profile a' }),
  ).toBeInTheDocument();
});

it('keeps revision measurements after stale rejection and blocks a background profile change', async () => {
  let current = measured;
  mocks.fetch.mockImplementation(async (_path, opts) => {
    if (opts?.method === 'PUT')
      throw Error('Profile changed; refresh before editing');
    return { data: [current] };
  });
  show();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Revise Large bag' }),
  );
  fireEvent.change(screen.getByLabelText('Outer length'), {
    target: { value: '850' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save new profile version' }),
  );
  await screen.findByText('Profile changed; refresh before editing');
  expect(screen.getByLabelText('Outer length')).toHaveValue('850');
  current = { ...measured, current_version: 3 };
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh packing profiles' }),
  );
  await screen.findByText(/Profile changed while editing/);
  expect(
    screen.getByRole('button', { name: 'Save new profile version' }),
  ).toBeDisabled();
});

it('does not apply a late profile revision to a newly selected business', async () => {
  let resolve!: (result: unknown) => void;
  mocks.fetch.mockImplementation(async (_path, opts) =>
    opts?.method === 'PUT'
      ? new Promise((done) => {
          resolve = done;
        })
      : { data: [measured] },
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onChange = vi.fn();
  const ui = (businessId: string) => (
    <QueryClientProvider client={client}>
      <ListingPackingFields
        businessId={businessId}
        unit="KG"
        value={[]}
        onChange={onChange}
      />
    </QueryClientProvider>
  );
  const view = render(ui('seller-a'));
  fireEvent.click(
    await screen.findByRole('button', { name: 'Revise Large bag' }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Save new profile version' }),
  );
  await waitFor(() => expect(resolve).toBeTypeOf('function'));
  view.rerender(ui('seller-b'));
  await act(async () => {
    resolve({ data: { ...measured, current_version: 3 } });
  });
  expect(onChange).not.toHaveBeenCalled();
  expect(
    screen.queryByText(/New profile version saved/),
  ).not.toBeInTheDocument();
  expect(client.getQueryData(['seller-packing-library', 'seller-a'])).toEqual([
    measured,
  ]);
});

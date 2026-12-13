import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { OperationalPin } from './operational-pin';
const state = vi.hoisted(() => ({
  businessId: 'business-a',
  actor: 'actor-a',
  fetch: vi.fn(),
  key: 0,
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: state.businessId,
    currentUser: { userId: state.actor },
  }),
}));
vi.mock('@/lib/api-client', () => ({
  vtFetch: state.fetch,
  generateIdempotencyKey: () => `key-${++state.key}`,
}));
vi.mock('next/dynamic', () => ({
  default: () =>
    function MapFixture({
      onChoose,
    }: {
      onChoose: (p: { latitude: number; longitude: number }) => void;
    }) {
      return (
        <button
          type="button"
          onClick={() => onChoose({ latitude: 19.076, longitude: 72.8777 })}
        >
          Choose controlled map pin
        </button>
      );
    },
}));
const props = {
  city: 'Mumbai',
  address: 'Warehouse gate',
  kind: 'PICKUP_GATE' as const,
  onChange: vi.fn(),
};
const gate = {
  id: 'saved',
  business_id: 'business-a',
  kind: 'PICKUP_GATE',
  current_version: 3,
  confirmation_status: 'USER_CONFIRMED',
  label: 'North warehouse',
  city: 'Pune',
  address_line: 'North loading entrance',
  latitude: '18.52',
  longitude: '73.85',
};
const mutations = () =>
  state.fetch.mock.calls.filter(([, options]) => options?.method === 'POST');
function fill() {
  fireEvent.click(screen.getByText('Enter coordinates manually'));
  fireEvent.change(screen.getByLabelText('Gate latitude'), {
    target: { value: '19.076' },
  });
  fireEvent.change(screen.getByLabelText('Gate longitude'), {
    target: { value: '72.8777' },
  });
}
async function defaultFetch(path: string, options?: { method?: string }) {
  if (options?.method === 'POST')
    return {
      data: path.endsWith('/confirm')
        ? {
            location_id: 'gate',
            version: 2,
            confirmation_status: 'USER_CONFIRMED',
          }
        : { id: 'gate', location: { version: 1 } },
    };
  return { data: [] };
}
beforeEach(() => {
  state.businessId = 'business-a';
  state.actor = 'actor-a';
  state.fetch.mockReset().mockImplementation(defaultFetch);
  props.onChange.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it('saves a scoped draft and uses the confirmed version', async () => {
  render(<OperationalPin {...props} />);
  fill();
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await waitFor(() =>
    expect(props.onChange).toHaveBeenLastCalledWith({
      locationId: 'gate',
      version: 2,
    }),
  );
  const calls = mutations();
  expect(calls[0][0]).toBe('/api/v1/businesses/business-a/locations');
  expect(JSON.parse(calls[1][1].body)).toEqual({
    expectedVersion: 1,
    pinConfirmed: true,
  });
});
it('blocks empty and out-of-India coordinates before mutation', async () => {
  render(<OperationalPin {...props} />);
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  expect(screen.getByRole('alert')).toHaveTextContent('exact gate pin');
  fill();
  fireEvent.change(screen.getByLabelText('Gate latitude'), {
    target: { value: '52' },
  });
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  expect(mutations()).toHaveLength(0);
});
it('preserves the mounted picker, coordinates and search input while city/address props change', () => {
  const view = render(<OperationalPin {...props} />);
  fill();
  const latitude = screen.getByLabelText('Gate latitude');
  const search = screen.getByLabelText('Find an address');
  fireEvent.change(search, { target: { value: 'Loading gate' } });
  view.rerender(
    <OperationalPin
      {...props}
      city="Mumbai East"
      address="Warehouse entrance two"
    />,
  );
  expect(screen.getByLabelText('Gate latitude')).toBe(latitude);
  expect(latitude).toHaveValue('19.076');
  expect(screen.getByLabelText('Find an address')).toBe(search);
  expect(search).toHaveValue('Loading gate');
});
it('reuses the same confirm key after a lost reply without creating another location', async () => {
  let fails = true;
  state.fetch.mockImplementation(async (path, options) => {
    if (path.endsWith('/confirm') && fails) {
      fails = false;
      throw Error('Network lost');
    }
    return defaultFetch(path, options);
  });
  render(<OperationalPin {...props} />);
  fill();
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await screen.findByText('Network lost');
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await waitFor(() =>
    expect(props.onChange).toHaveBeenLastCalledWith({
      locationId: 'gate',
      version: 2,
    }),
  );
  const calls = mutations();
  expect(calls).toHaveLength(3);
  expect(calls[1][1].idempotencyKey).toBe(calls[2][1].idempotencyKey);
});
it('reuses the same create key after a lost create reply', async () => {
  let fails = true;
  state.fetch.mockImplementation(async (path, options) => {
    if (options?.method === 'POST' && !path.endsWith('/confirm') && fails) {
      fails = false;
      throw Error('Create reply lost');
    }
    return defaultFetch(path, options);
  });
  render(<OperationalPin {...props} />);
  fill();
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await screen.findByText('Create reply lost');
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await waitFor(() => expect(mutations()).toHaveLength(3));
  expect(mutations()[0][1].idempotencyKey).toBe(
    mutations()[1][1].idempotencyKey,
  );
});
it('selects only current confirmed same-business same-purpose gates without another mutation', async () => {
  state.fetch.mockResolvedValue({
    data: [
      gate,
      { ...gate, id: 'other-business', business_id: 'b' },
      { ...gate, id: 'wrong-kind', kind: 'DELIVERY_GATE' },
      { ...gate, id: 'draft', confirmation_status: 'UNCONFIRMED' },
      { ...gate, id: 'no-pin', latitude: null },
    ],
  });
  const changed = vi.fn();
  render(<OperationalPin {...props} onAddressChange={changed} />);
  await screen.findByRole('option', { name: /North warehouse/ });
  expect(screen.getAllByRole('option')).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Saved Gates / Warehouses'), {
    target: { value: 'saved' },
  });
  expect(changed).toHaveBeenLastCalledWith({
    city: 'Pune',
    address: 'North loading entrance',
    pin: { locationId: 'saved', version: 3 },
  });
  expect(mutations()).toHaveLength(0);
});
it('retires a delayed confirmation when the business or actor changes', async () => {
  let finish!: (value: unknown) => void;
  state.fetch.mockImplementation((path, options) =>
    path.endsWith('/confirm')
      ? new Promise((r) => {
          finish = r;
        })
      : defaultFetch(path, options),
  );
  const view = render(<OperationalPin {...props} />);
  fill();
  props.onChange.mockClear();
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await waitFor(() => expect(mutations()).toHaveLength(2));
  state.businessId = 'business-b';
  state.actor = 'actor-b';
  view.rerender(<OperationalPin {...props} />);
  await act(async () =>
    finish({
      data: {
        location_id: 'gate',
        version: 2,
        confirmation_status: 'USER_CONFIRMED',
      },
    }),
  );
  expect(props.onChange).toHaveBeenCalledWith(undefined);
  expect(props.onChange).not.toHaveBeenCalledWith({
    locationId: 'gate',
    version: 2,
  });
});
it('does not bind a confirmation to edited address text', async () => {
  let finish!: (value: unknown) => void;
  state.fetch.mockImplementation((path, options) =>
    path.endsWith('/confirm')
      ? new Promise((r) => {
          finish = r;
        })
      : defaultFetch(path, options),
  );
  const view = render(<OperationalPin {...props} />);
  fill();
  props.onChange.mockClear();
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await waitFor(() => expect(mutations()).toHaveLength(2));
  view.rerender(
    <OperationalPin {...props} address="Different loading entrance" />,
  );
  await act(async () =>
    finish({
      data: {
        location_id: 'gate',
        version: 2,
        confirmation_status: 'USER_CONFIRMED',
      },
    }),
  );
  expect(props.onChange).not.toHaveBeenCalledWith({
    locationId: 'gate',
    version: 2,
  });
});
it('debounces search, ignores an older reply, and fills structured city/address without auto-confirmation', async () => {
  let first!: (value: unknown) => void;
  state.fetch.mockImplementation((path, options) => {
    if (path.endsWith('/geocode')) {
      if (options.params.q === 'first gate')
        return new Promise((r) => {
          first = r;
        });
      return Promise.resolve({
        data: [
          {
            label: 'Pune warehouse',
            city: 'Pune',
            latitude: 18.52,
            longitude: 73.85,
          },
        ],
      });
    }
    return defaultFetch(path, options);
  });
  const changed = vi.fn();
  render(<OperationalPin {...props} onAddressChange={changed} />);
  const search = screen.getByLabelText('Find an address');
  fireEvent.change(search, { target: { value: 'fir' } });
  expect(
    state.fetch.mock.calls.filter(([p]) => p.endsWith('/geocode')),
  ).toHaveLength(0);
  fireEvent.change(search, { target: { value: 'first gate' } });
  await waitFor(() => expect(first).toBeTypeOf('function'));
  fireEvent.change(search, { target: { value: 'second gate' } });
  await screen.findByRole('button', { name: /Pune warehouse/ });
  await act(async () =>
    first({
      data: [{ label: 'Old private gate', latitude: 19, longitude: 73 }],
    }),
  );
  expect(screen.queryByText('Old private gate')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Pune warehouse/ }));
  expect(changed).toHaveBeenLastCalledWith({
    city: 'Pune',
    address: 'Pune warehouse',
    pin: undefined,
  });
  expect(mutations()).toHaveLength(0);
});
it('retains a selected map pin when reverse lookup fails and supports manual confirmation', async () => {
  state.fetch.mockImplementation((path, options) =>
    path.endsWith('/reverse-geocode')
      ? Promise.reject(Error('provider down'))
      : defaultFetch(path, options),
  );
  render(<OperationalPin {...props} />);
  fireEvent.click(screen.getByText('Choose gate on interactive map'));
  fireEvent.click(await screen.findByText('Choose controlled map pin'));
  await screen.findByText(/Nearby address unavailable/);
  expect(screen.getByLabelText('Gate latitude')).toHaveValue('19.076000');
  fireEvent.click(screen.getByText('I verified this gate — confirm'));
  await waitFor(() =>
    expect(props.onChange).toHaveBeenLastCalledWith({
      locationId: 'gate',
      version: 2,
    }),
  );
});
it('does not let stale reverse lookup overwrite a manually corrected pin', async () => {
  let finish!: (value: unknown) => void;
  state.fetch.mockImplementation((path, options) =>
    path.endsWith('/reverse-geocode')
      ? new Promise((r) => {
          finish = r;
        })
      : defaultFetch(path, options),
  );
  const changed = vi.fn();
  render(<OperationalPin {...props} onAddressChange={changed} />);
  fireEvent.click(screen.getByText('Choose gate on interactive map'));
  fireEvent.click(await screen.findByText('Choose controlled map pin'));
  fireEvent.change(screen.getByLabelText('Gate latitude'), {
    target: { value: '20' },
  });
  await act(async () =>
    finish({
      data: [
        {
          label: 'Stale nearby address',
          city: 'Mumbai',
          latitude: 19.076,
          longitude: 72.8777,
        },
      ],
    }),
  );
  expect(changed).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Gate latitude')).toHaveValue('20');
});
it('recovers a failed saved-gates read without blocking a new gate', async () => {
  let fail = true;
  state.fetch.mockImplementation((path, options) => {
    if (!options?.method && path.endsWith('/locations') && fail) {
      fail = false;
      return Promise.reject(Error('offline'));
    }
    return defaultFetch(path, options);
  });
  render(<OperationalPin {...props} />);
  await screen.findByText(/Saved gates unavailable/);
  expect(screen.getByText('I verified this gate — confirm')).toBeEnabled();
  fireEvent.click(screen.getByText('Retry saved gates'));
  await screen.findByText(/No confirmed pickup gates/);
});

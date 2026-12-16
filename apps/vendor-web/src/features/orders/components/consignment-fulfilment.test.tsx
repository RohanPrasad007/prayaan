import {
  pickupReadinessFixture,
  issuedPickupFixture,
} from '@/test/pickup-fixtures';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import { vtFetch } from '@/lib/api-client';
import { ConsignmentFulfilment } from './consignment-fulfilment';
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  vtFetch: vi.fn(),
}));
const seller = '550e8400-e29b-41d4-a716-446655440001',
  buyer = '550e8400-e29b-41d4-a716-446655440002',
  cargoId = '550e8400-e29b-41d4-a716-446655440003',
  tripId = '550e8400-e29b-41d4-a716-446655440004',
  challengeId = '550e8400-e29b-41d4-a716-446655440005';
const cargo: SupplierConsignment = {
  consignmentId: cargoId,
  supplierId: seller,
  supplierName: 'Seller',
  originLocation: 'Pune',
  destinationLocation: 'Mumbai',
  items: [],
  goodsSubtotal: 100,
  allocatedFreight: 10,
  consignmentTotal: 110,
  status: 'assigned',
  backendStatus: 'ASSIGNED',
  version: 2,
  packingVersion: 1,
  isCargoReady: false,
  cargoRequirements: {
    requiredBodyType: 'CLOSED',
    requiresRefrigeration: true,
    isHazmat: false,
    maxPackageLengthM: 2,
  },
  originDetails: {
    city: 'Pune',
    address: 'Warehouse Gate 4',
    sourceLocationVersion: 2,
  },
};
const order: AggregateOrder = {
  orderId: '550e8400-e29b-41d4-a716-446655440006',
  orderReference: 'ORD-TEST',
  buyerId: buyer,
  buyerBusinessName: 'Buyer',
  consignments: [cargo],
  aggregateGoodsAmount: 100,
  aggregateFreightAmount: 10,
  additionalCharges: 0,
  aggregateOrderTotal: 110,
  advanceAmountRequired: 30,
  remainingBalanceAmount: 80,
  status: 'confirmed',
  timeline: [],
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};
const clients: QueryClient[] = [];
function setup(
  extra: Partial<ComponentProps<typeof ConsignmentFulfilment>> = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  const onSaved = vi.fn().mockResolvedValue(undefined);
  const props = {
    cargo,
    order,
    userId: 'user-a',
    businessId: seller,
    workspace: 'SELLER' as const,
    canSell: true,
    canBuy: true,
    readValid: true,
    onSaved,
    ...extra,
  };
  const tree = (p: typeof props) => (
    <QueryClientProvider client={client}>
      <ConsignmentFulfilment {...p} />
    </QueryClientProvider>
  );
  const view = render(tree(props));
  const legacy = screen.queryByRole('button', {
    name: 'Use actual measured totals instead (legacy capacity units)',
  });
  if (legacy) fireEvent.click(legacy);
  return {
    ...view,
    onSaved,
    client,
    props,
    rerender: (p: Partial<typeof props>) =>
      view.rerender(tree({ ...props, ...p })),
  };
}
beforeEach(() => {
  vi.mocked(vtFetch)
    .mockReset()
    .mockImplementation(async (path: string) => ({
      data: path.endsWith('pickup-code-readiness')
        ? {
            ...pickupReadinessFixture(cargoId),
            consignmentId: cargoId,
            canIssueCode: false,
            blocker: {
              responsibleRole: 'BUYER',
              action: 'Accept current freight',
            },
          }
        : [],
    }));
});
afterEach(() => {
  for (const c of clients) c.clear();
  clients.length = 0;
  vi.useRealTimers();
});
function measurements() {
  for (const [label, value] of [
    ['Measured weight (kg)', '250'],
    ['Measured volume (m³)', '3.5'],
    ['Actual package count', '10'],
    ['Measured package equivalents', '12'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByLabelText(/I measured this cargo/));
}
it('blocks another selected business and the buyer role from seller actions without even reading seller endpoints', () => {
  const view = setup({ businessId: buyer, workspace: 'BUYER' });
  expect(
    screen.queryByRole('region', { name: 'Seller pickup and fulfilment' }),
  ).not.toBeInTheDocument();
  expect(vtFetch).not.toHaveBeenCalled();
  view.rerender({
    businessId: '550e8400-e29b-41d4-a716-446655440099',
    workspace: 'SELLER',
  });
  expect(vtFetch).not.toHaveBeenCalled();
});
it('allows the actual seller in Buying presentation to stage validated cargo with refrigeration/body/hazard requirements', async () => {
  vi.mocked(vtFetch).mockImplementation(async (path, options) => {
    if (options?.method === 'POST')
      return { data: { id: cargoId, is_cargo_ready: true } };
    return {
      data: {
        ...pickupReadinessFixture(cargoId),
        consignmentId: cargoId,
        canIssueCode: false,
        blocker: null,
      },
    };
  });
  const view = setup({ workspace: 'BUYER' });
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  );
  expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
  expect(
    vi.mocked(vtFetch).mock.calls.filter((c) => c[1]?.method === 'POST'),
  ).toHaveLength(0);
  measurements();
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  );
  await waitFor(() => expect(view.onSaved).toHaveBeenCalled());
  const write = vi
    .mocked(vtFetch)
    .mock.calls.find((c) => c[0].endsWith('/ready'));
  expect(JSON.parse(String(write?.[1]?.body))).toEqual({
    weightKg: 250,
    volumeM3: 3.5,
    packageCount: 10,
    packageEquivalent: 12,
    requiredBodyType: 'CLOSED',
    requiresRefrigeration: true,
    isHazmat: false,
    maxPackageLengthM: 2,
    expectedConsignmentVersion: 2,
    expectedPackingVersion: 1,
  });
  expect(write?.[1]?.idempotencyKey).toMatch(/^fulfilment_/);
});
it('prevents duplicate readiness submission while the actual write is unresolved', async () => {
  let resolve!: (value: {
    data: { id: string; is_cargo_ready: boolean };
  }) => void;
  vi.mocked(vtFetch).mockImplementation(async (path, options) =>
    options?.method === 'POST'
      ? new Promise((done) => {
          resolve = done;
        })
      : {
          data: {
            ...pickupReadinessFixture(cargoId),
            consignmentId: cargoId,
            canIssueCode: false,
            blocker: null,
          },
        },
  );
  setup();
  measurements();
  const button = screen.getByRole('button', {
    name: 'Confirm cargo staged and ready',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() =>
    expect(
      vi.mocked(vtFetch).mock.calls.filter((c) => c[1]?.method === 'POST'),
    ).toHaveLength(1),
  );
  await act(async () =>
    resolve({ data: { id: cargoId, is_cargo_ready: true } }),
  );
});
it('keeps uncertain outcomes blocked until current order state is successfully refreshed', async () => {
  vi.mocked(vtFetch).mockImplementation(async (_path, options) => {
    if (options?.method === 'POST') throw new Error('Response lost');
    return {
      data: {
        ...pickupReadinessFixture(cargoId),
        consignmentId: cargoId,
        canIssueCode: false,
        blocker: null,
      },
    };
  });
  const saved = vi.fn().mockRejectedValue(new Error('Refresh offline'));
  const view = setup({ onSaved: saved });
  measurements();
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  );
  expect(
    await screen.findByText(/The outcome is uncertain/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  ).toBeDisabled();
  view.rerender({ readValid: false });
  view.rerender({
    readValid: true,
    onSaved: vi.fn().mockResolvedValue(undefined),
  });
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
    ).toBeEnabled(),
  );
});
it('requires a fresh accepted pickup gate, issues the real code and keeps it out of Query cache', async () => {
  let allowed = false;
  let issued: ReturnType<typeof issuedPickupFixture> | undefined;
  vi.mocked(vtFetch).mockImplementation(async (path, options) => {
    if (options?.method === 'POST') {
      issued = issuedPickupFixture(tripId, challengeId);
      return { data: issued };
    }
    return {
      data: pickupReadinessFixture(
        cargoId,
        {
          canIssueCode: allowed,
          blocker: allowed
            ? null
            : { responsibleRole: 'BUYER', action: 'Accept current freight' },
        },
        issued,
      ),
    };
  });
  const view = setup({ cargo: { ...cargo, isCargoReady: true, tripId } });
  const issue = screen.getByRole('button', {
    name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
  });
  expect(
    await screen.findByText('BUYER: Accept current freight'),
  ).toBeInTheDocument();
  expect(issue).toBeDisabled();
  allowed = true;
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh pickup prerequisites' }),
  );
  await waitFor(() => expect(issue).toBeEnabled());
  fireEvent.click(issue);
  expect(await screen.findByText('654321')).toBeInTheDocument();
  expect(issue).toBeDisabled();
  expect(
    JSON.stringify(
      view.client
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    ),
  ).not.toContain('654321');
});
it('enables self-dispatch only from a checked setting and sends seller-declared transport without simulated IDs', async () => {
  let enabled = false;
  vi.mocked(vtFetch).mockImplementation(async (path, options) => {
    if (path.endsWith('/self-dispatch-settings')) {
      enabled = true;
      return { data: { businessId: seller, enabled: true } };
    }
    if (options?.method === 'POST')
      return { data: { consignment_id: cargoId, status: 'IN_TRANSIT' } };
    if (path.endsWith('/me'))
      return { data: { businesses: [{ id: seller, role: 'OWNER' }] } };
    if (path.includes('/businesses/'))
      return { data: { id: seller, self_dispatch_enabled: enabled } };
    return {
      data: {
        ...pickupReadinessFixture(cargoId),
        consignmentId: cargoId,
        canIssueCode: false,
        blocker: null,
      },
    };
  });
  setup({
    cargo: {
      ...cargo,
      backendStatus: 'READY',
      status: 'ready_for_dispatch',
      isCargoReady: true,
    },
  });
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Enable seller-managed delivery for this business',
    }),
  );
  await screen.findByRole('button', { name: 'Start seller-managed delivery' });
  for (const [label, value] of [
    ['Seller-declared vehicle registration', 'mh 12 ab 1234'],
    ['Seller-declared Driver name', 'Delivery Operator'],
    ['Driver phone (E.164 or Indian mobile)', '9876543210'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByLabelText(/I confirm the actual vehicle/));
  fireEvent.click(
    screen.getByRole('button', { name: 'Start seller-managed delivery' }),
  );
  await waitFor(() =>
    expect(
      vi
        .mocked(vtFetch)
        .mock.calls.some((c) => c[0].endsWith('/self-dispatch')),
    ).toBe(true),
  );
  const write = vi
    .mocked(vtFetch)
    .mock.calls.find((c) => c[0].endsWith('/self-dispatch'));
  expect(JSON.parse(String(write?.[1]?.body))).toEqual({
    vehicleRegistration: 'MH12AB1234',
    driverName: 'Delivery Operator',
    driverPhoneE164: '+919876543210',
  });
});
it('submits seller proof but never marks buyer receipt locally', async () => {
  const view = setup({
    cargo: {
      ...cargo,
      status: 'in_transit',
      backendStatus: 'IN_TRANSIT',
      sellerDispatch: {
        status: 'IN_TRANSIT',
        vehicleRegistration: 'MH12AB1234',
      },
    },
  });
  vi.mocked(vtFetch).mockResolvedValue({
    data: { consignment_id: cargoId, status: 'DELIVERY_PENDING_CONFIRMATION' },
  });
  fireEvent.change(screen.getByLabelText('Delivery proof reference'), {
    target: { value: 'POD-REFERENCE-123' },
  });
  fireEvent.change(screen.getByLabelText('Receiver name'), {
    target: { value: 'Authorized Receiver' },
  });
  fireEvent.click(
    screen.getByLabelText(/I confirm this is the actual delivery evidence/),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit seller delivery proof' }),
  );
  await waitFor(() => expect(view.onSaved).toHaveBeenCalled());
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.find(([, options]) => options?.method === 'POST')?.[0],
  ).toBe(`/api/v1/consignments/${cargoId}/self-dispatch/submit-delivery`);
  expect(screen.queryByText(/Delivery confirmed/)).not.toBeInTheDocument();
});
it('issues a scoped final-receipt PIN without another email, checkbox or confirmation action', async () => {
  const pending = {
    ...cargo,
    status: 'delivery_pending_confirmation' as const,
    backendStatus: 'DELIVERY_PENDING_CONFIRMATION',
    tripId,
    deliveryReceiptReady: false,
  };
  vi.mocked(vtFetch).mockResolvedValue({
    data: {
      code: '112233',
      expiresInSeconds: 300,
      tripId,
      consignmentId: cargoId,
    },
  });
  const view = setup({ businessId: buyer, workspace: 'BUYER', cargo: pending });
  expect(
    screen.getByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Request buyer email confirmation' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  view.rerender({ cargo: { ...pending, deliveryReceiptReady: true } });
  fireEvent.click(
    screen.getByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  );
  await screen.findByText('112233');
  expect(vi.mocked(vtFetch).mock.calls.map((c) => c[0])).toEqual([
    `/api/v1/trips/${tripId}/consignments/${cargoId}/delivery-code`,
  ]);
  expect(
    screen.getByText(/Successful Driver verification confirms goods received/),
  ).toBeVisible();
  view.rerender({
    cargo: {
      ...pending,
      deliveryReceiptReady: true,
      deliveryReceiptVerifiedAt: '2026-12-11T00:00:00Z',
    },
  });
  expect(screen.getByText(/pending reviewed reconciliation/)).toBeVisible();
  expect(screen.queryByText('112233')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).not.toBeInTheDocument();
  view.rerender({ cargo: { ...pending, backendStatus: 'DELIVERED' } });
  expect(screen.getByText('Goods received · Delivery complete')).toBeVisible();
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.every((c) => !c[0].includes('action-confirmations')),
  ).toBe(true);
});

it('reuses the same idempotency key when a reply is lost and authoritative readback permits a retry', async () => {
  let attempts = 0;
  vi.mocked(vtFetch).mockImplementation(async (path, options) => {
    if (options?.method === 'POST') {
      if (++attempts === 1) throw Error('Response lost');
      return { data: { id: cargoId, is_cargo_ready: true } };
    }
    return {
      data: {
        ...pickupReadinessFixture(cargoId),
        consignmentId: cargoId,
        canIssueCode: false,
        blocker: null,
      },
    };
  });
  setup();
  measurements();
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  );
  await screen.findByText(/Server state was refreshed/);
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  );
  await waitFor(() => expect(attempts).toBe(2));
  const calls = vi
    .mocked(vtFetch)
    .mock.calls.filter((c) => c[1]?.method === 'POST');
  expect(calls[0][1]?.idempotencyKey).toBe(calls[1][1]?.idempotencyKey);
});
it('stops a second buyer write when the selected business changes during email verification', async () => {
  let finish!: (value: { data: { verified: boolean } }) => void;
  vi.mocked(vtFetch).mockImplementation(async (path) => {
    if (path === '/api/v1/action-confirmations')
      return {
        data: {
          confirmationId: challengeId,
          expiresInSeconds: 300,
          resourceId: cargoId,
        },
      };
    if (path.endsWith('/verify'))
      return new Promise((resolve) => {
        finish = resolve;
      });
    throw Error('Unexpected write after workspace change');
  });
  const pending = {
    ...cargo,
    status: 'delivery_pending_confirmation' as const,
    backendStatus: 'DELIVERY_PENDING_CONFIRMATION',
    sellerDispatch: {
      status: 'DELIVERY_PENDING_CONFIRMATION',
      proofReference: 'POD-FIXTURE',
      receiverName: 'Receiver',
    },
  };
  const view = setup({ businessId: buyer, workspace: 'BUYER', cargo: pending });
  fireEvent.click(
    screen.getByRole('button', { name: 'Request buyer email confirmation' }),
  );
  fireEvent.change(await screen.findByLabelText('Buyer email action code'), {
    target: { value: '123456' },
  });
  fireEvent.click(
    screen.getByLabelText(/I actually received this consignment/),
  );
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Verify email and confirm actual receipt',
    }),
  );
  await waitFor(() => expect(finish).toBeDefined());
  view.rerender({ businessId: seller, workspace: 'SELLER' });
  await act(async () => finish({ data: { verified: true } }));
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.some((c) => c[0].endsWith('/confirm-delivery')),
  ).toBe(false);
});

it('blocks pending cargo readiness until a saved packing version exists and requires fresh measured confirmation after that revision', async () => {
  vi.mocked(vtFetch).mockImplementation(async (path) => ({
    data: path.includes('/packing/')
      ? []
      : {
          ...pickupReadinessFixture(cargoId),
          consignmentId: cargoId,
          canIssueCode: false,
          blocker: null,
        },
  }));
  const pending = {
    ...cargo,
    status: 'placed' as const,
    backendStatus: 'PENDING',
    packingVersion: undefined,
  };
  const view = setup({ cargo: pending });
  expect(
    await screen.findByText(
      /Save the packing declaration above before confirming/,
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  ).toBeDisabled();
  view.rerender({ cargo: { ...pending, version: 3, packingVersion: 1 } });
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Use actual measured totals instead (legacy capacity units)',
    }),
  );
  expect(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  ).toBeEnabled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  );
  expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
  expect(
    vi.mocked(vtFetch).mock.calls.some((c) => c[1]?.method === 'POST'),
  ).toBe(false);
});

it('explains false pickup permission without a blocker and recovers through the real refresh read', async () => {
  let allow = false;
  vi.mocked(vtFetch).mockImplementation(async () => ({
    data: {
      ...pickupReadinessFixture(cargoId),
      consignmentId: cargoId,
      canIssueCode: allow,
      blocker: null,
    },
  }));
  setup({ cargo: { ...cargo, isCargoReady: true } });
  const issue = screen.getByRole('button', {
    name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
  });
  await waitFor(() =>
    expect(issue).toHaveAccessibleDescription(
      /Current permission to generate a pickup PIN is not confirmed/,
    ),
  );
  expect(issue).toBeDisabled();
  allow = true;
  fireEvent.click(screen.getByText('Refresh pickup prerequisites'));
  await waitFor(() => expect(issue).toBeEnabled());
  expect(issue).not.toHaveAccessibleDescription(/not confirmed/);
});
it('describes readiness loading, access failure and safe recovery while keeping issuance disabled', async () => {
  let finish!: (value: { data: unknown }) => void;
  vi.mocked(vtFetch).mockImplementation((path) =>
    path.endsWith('/pickup-code-readiness')
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : Promise.resolve({ data: [] }),
  );
  setup({ cargo: { ...cargo, isCargoReady: true } });
  const issue = screen.getByRole('button', {
    name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
  });
  expect(issue).toHaveAccessibleDescription(
    /Checking current pickup prerequisites/,
  );
  await act(async () =>
    finish({
      data: {
        ...pickupReadinessFixture(cargoId),
        consignmentId: cargoId,
        canIssueCode: true,
        blocker: null,
      },
    }),
  );
  await waitFor(() => expect(issue).toBeEnabled());
  vi.mocked(vtFetch).mockRejectedValueOnce(
    Object.assign(new Error('Controlled access refusal'), { status: 403 }),
  );
  fireEvent.click(screen.getByText('Refresh pickup prerequisites'));
  await screen.findByText(
    /This account or selected business is not authorized/,
  );
  expect(issue).toBeDisabled();
  expect(issue).toHaveAccessibleDescription(
    /Pickup permission could not be checked/,
  );
});
it.each([
  ['Measured weight (kg)', '0', 'Use a positive measured value.'],
  ['Measured volume (m³)', '-1', 'Use a positive measured value.'],
  ['Actual package count', '1.5', 'Use a whole package count.'],
  ['Measured package equivalents', '', 'Enter the measured value.'],
])(
  'keeps staging validation discoverable and retains invalid %s',
  async (label, value, error) => {
    setup();
    measurements();
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    const action = screen.getByRole('button', {
      name: 'Confirm cargo staged and ready',
    });
    expect(action).toBeEnabled();
    expect(action).toHaveAccessibleDescription(/positive whole package count/);
    fireEvent.click(action);
    await screen.findByText(error);
    expect(screen.getByLabelText(label)).toHaveValue(value);
    expect(
      vi
        .mocked(vtFetch)
        .mock.calls.filter(([, options]) => options?.method === 'POST'),
    ).toHaveLength(0);
  },
);
it('offers a read-only uncertain-outcome recovery and preserves measured drafts without another write', async () => {
  vi.mocked(vtFetch).mockImplementation(async (_path, options) => {
    if (options?.method === 'POST') throw Error('Response lost');
    return {
      data: {
        ...pickupReadinessFixture(cargoId),
        consignmentId: cargoId,
        canIssueCode: false,
        blocker: null,
      },
    };
  });
  const saved = vi
    .fn()
    .mockRejectedValueOnce(Error('Refresh offline'))
    .mockResolvedValue(undefined);
  setup({ onSaved: saved });
  measurements();
  const action = screen.getByRole('button', {
    name: 'Confirm cargo staged and ready',
  });
  fireEvent.click(action);
  const refresh = await screen.findByRole('button', {
    name: 'Refresh current order state',
  });
  expect(action).toHaveAccessibleDescription(/previous outcome is uncertain/);
  fireEvent.click(refresh);
  await waitFor(() => expect(action).toBeEnabled());
  expect(screen.getByLabelText('Measured weight (kg)')).toHaveValue('250');
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.filter(([, options]) => options?.method === 'POST'),
  ).toHaveLength(1);
});
it('announces pickup reissue cooldown while keeping the existing private code visible', async () => {
  let issued: ReturnType<typeof issuedPickupFixture> | undefined;
  vi.mocked(vtFetch).mockImplementation(async (_path, options) => {
    if (options?.method === 'POST') {
      issued = issuedPickupFixture(tripId, challengeId);
      return { data: issued };
    }
    return { data: pickupReadinessFixture(cargoId, {}, issued) };
  });
  setup({ cargo: { ...cargo, isCargoReady: true } });
  const issue = screen.getByRole('button', {
    name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
  });
  await waitFor(() => expect(issue).toBeEnabled());
  fireEvent.click(issue);
  await screen.findByText('654321');
  expect(issue).toBeDisabled();
  expect(issue).toHaveAccessibleDescription(
    /new pickup PIN can be requested in/,
  );
  expect(issue).toHaveAccessibleDescription(/after/);
});
it('reconciles a lost issuance reply using non-secret timing without automatically repeating the write', async () => {
  let issued: ReturnType<typeof issuedPickupFixture> | undefined;
  vi.mocked(vtFetch).mockImplementation(async (path, options) => {
    if (path.endsWith('/pickup-code') && options?.method === 'POST') {
      issued = issuedPickupFixture(tripId, challengeId);
      throw Error('Lost PIN reply');
    }
    if (path.endsWith('/pickup-code-readiness'))
      return { data: pickupReadinessFixture(cargoId, {}, issued) };
    return { data: [] };
  });
  setup({ cargo: { ...cargo, isCargoReady: true } });
  const issue = screen.getByRole('button', {
    name: 'Generate Driver pickup PIN',
  });
  await waitFor(() => expect(issue).toBeEnabled());
  fireEvent.click(issue);
  await screen.findByText(
    /A pickup PIN is active, but its secret is not stored/,
  );
  expect(screen.queryByText('654321')).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Reissue Driver pickup PIN' }),
  ).toBeDisabled();
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.filter(
        ([p, o]) => p.endsWith('/pickup-code') && o?.method === 'POST',
      ),
  ).toHaveLength(1);
});

it('does not read seller endpoints when Selling capability is absent even with a seller presentation', () => {
  setup({ canSell: false, workspace: 'SELLER' });
  expect(screen.getByRole('status')).toHaveTextContent(
    'Selling capability is required',
  );
  expect(vtFetch).not.toHaveBeenCalled();
});
it('retires a pending seller write before its completion can refresh a replacement scope', async () => {
  let finish!: (value: {
    data: { id: string; is_cargo_ready: boolean };
  }) => void;
  vi.mocked(vtFetch).mockImplementation(async (_path, options) =>
    options?.method === 'POST'
      ? new Promise((done) => {
          finish = done;
        })
      : {
          data: {
            ...pickupReadinessFixture(cargoId),
            consignmentId: cargoId,
            canIssueCode: false,
            blocker: null,
          },
        },
  );
  const view = setup({ workspace: 'BUYER' });
  measurements();
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  );
  await waitFor(() => expect(finish).toBeTypeOf('function'));
  view.unmount();
  await act(async () =>
    finish({ data: { id: cargoId, is_cargo_ready: true } }),
  );
  expect(view.onSaved).not.toHaveBeenCalled();
});

it('blocks carrier receipt entirely without exact assignment and never sends a challenge', () => {
  setup({
    businessId: buyer,
    workspace: 'BUYER',
    cargo: {
      ...cargo,
      status: 'delivery_pending_confirmation',
      backendStatus: 'DELIVERY_PENDING_CONFIRMATION',
      deliveryReceiptReady: true,
      deliveryReceiptVerifiedAt: '2026-12-12T00:00:00Z',
      tripResolution: { state: 'AMBIGUOUS' },
    },
  });
  expect(screen.getByRole('status')).toHaveTextContent(
    "Refresh this delivery's assignment",
  );
  expect(vtFetch).not.toHaveBeenCalled();
});
it('rejects a returned handoff code bound to another trip without displaying it', async () => {
  vi.mocked(vtFetch).mockResolvedValue({
    data: {
      tripId: '550e8400-e29b-41d4-a716-446655440099',
      consignmentId: cargoId,
      code: '600123',
      expiresInSeconds: 300,
    },
  });
  setup({
    businessId: buyer,
    workspace: 'BUYER',
    cargo: {
      ...cargo,
      status: 'delivery_pending_confirmation',
      backendStatus: 'DELIVERY_PENDING_CONFIRMATION',
      tripId,
      deliveryReceiptReady: true,
    },
  });
  fireEvent.click(
    screen.getByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  );
  await screen.findByText(/Delivery PIN response is incomplete/);
  expect(screen.queryByText('600123', { exact: true })).not.toBeInTheDocument();
});

function deliveryTiming(
  codeState:
    'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'VERIFIED' | 'EXHAUSTED' = 'ACTIVE',
) {
  const time = Date.now();
  return {
    consignmentId: cargoId,
    challengeId,
    tripId,
    issuedAt: new Date(time).toISOString(),
    expiresAt: new Date(time + 300000).toISOString(),
    reissueAt: new Date(time + 60000).toISOString(),
    serverNow: new Date(time).toISOString(),
    codeState,
    receivedAt: time,
  };
}
const pendingReceipt = {
  ...cargo,
  status: 'delivery_pending_confirmation' as const,
  backendStatus: 'DELIVERY_PENDING_CONFIRMATION',
  tripId,
  deliveryReceiptReady: true,
};
it('restores non-secret cooldown after reopening without issuing or inventing a private PIN', () => {
  vi.useFakeTimers();
  setup({
    businessId: buyer,
    workspace: 'BUYER',
    cargo: { ...pendingReceipt, deliveryCodeState: deliveryTiming() },
  });
  expect(
    screen.getByRole('button', { name: 'Replace delivery PIN' }),
  ).toBeDisabled();
  expect(
    screen.getByText(/A PIN is active, but its private value is not stored/),
  ).toBeVisible();
  expect(screen.getByRole('timer')).toHaveAttribute('aria-live', 'off');
  act(() => vi.advanceTimersByTime(61000));
  expect(
    screen.getByRole('button', { name: 'Replace delivery PIN' }),
  ).toBeEnabled();
  expect(vtFetch).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(240000));
  expect(screen.getByText(/previous PIN has expired/)).toBeVisible();
  expect(vtFetch).not.toHaveBeenCalled();
});
it('retires a private PIN after a different server challenge replaces it and preserves the current cooldown', async () => {
  vi.mocked(vtFetch).mockResolvedValue({
    data: {
      code: '112233',
      expiresInSeconds: 300,
      tripId,
      consignmentId: cargoId,
      challengeId,
    },
  });
  const v = setup({
    businessId: buyer,
    workspace: 'BUYER',
    cargo: pendingReceipt,
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Generate delivery PIN' }),
  );
  await screen.findByText('112233');
  v.rerender({
    cargo: {
      ...pendingReceipt,
      deliveryCodeState: {
        ...deliveryTiming(),
        challengeId: '550e8400-e29b-41d4-a716-446655440007',
      },
    },
  });
  expect(screen.queryByText('112233')).not.toBeInTheDocument();
  expect(
    screen.getByText(/A PIN is active, but its private value is not stored/),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Replace delivery PIN' }),
  ).toBeDisabled();
  expect(vi.mocked(vtFetch).mock.calls).toHaveLength(1);
});
it.each(['REVOKED', 'EXHAUSTED'] as const)(
  'hides a private PIN when server state becomes %s',
  async (codeState) => {
    vi.mocked(vtFetch).mockResolvedValue({
      data: {
        code: '112233',
        expiresInSeconds: 300,
        tripId,
        consignmentId: cargoId,
        challengeId,
      },
    });
    const v = setup({
      businessId: buyer,
      workspace: 'BUYER',
      cargo: pendingReceipt,
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Generate delivery PIN' }),
    );
    await screen.findByText('112233');
    v.rerender({
      cargo: {
        ...pendingReceipt,
        deliveryCodeState: deliveryTiming(codeState),
      },
    });
    expect(screen.queryByText('112233')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Replace delivery PIN' }),
    ).toBeDisabled();
  },
);
it('does not offer a replacement when server timing confirms a verified legacy pending handover', () => {
  setup({
    businessId: buyer,
    workspace: 'BUYER',
    cargo: { ...pendingReceipt, deliveryCodeState: deliveryTiming('VERIFIED') },
  });
  expect(screen.getByText(/pending reviewed reconciliation/)).toBeVisible();
  expect(
    screen.queryByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).not.toBeInTheDocument();
  expect(vtFetch).not.toHaveBeenCalled();
});

async function sellerWithIssuedPin() {
  let issued: ReturnType<typeof issuedPickupFixture> | undefined;
  let override: Record<string, unknown> = {};
  vi.mocked(vtFetch).mockImplementation(async (path, options) => {
    if (path.endsWith('/pickup-code') && options?.method === 'POST') {
      issued = issuedPickupFixture(tripId, challengeId);
      return { data: issued };
    }
    return {
      data: { ...pickupReadinessFixture(cargoId, {}, issued), ...override },
    };
  });
  const view = setup({ cargo: { ...cargo, isCargoReady: true } });
  const button = screen.getByRole('button', {
    name: 'Generate Driver pickup PIN',
  });
  await waitFor(() => expect(button).toBeEnabled());
  const initialRead = view.client
    .getQueryCache()
    .getAll()
    .find((query) => query.queryKey.includes('seller-pickup-readiness'))!;
  const beforeIssue = initialRead.state.data;
  fireEvent.click(button);
  await screen.findByText('654321');
  return {
    ...view,
    initialReadKey: initialRead.queryKey,
    beforeIssue,
    changeReadiness: (value: Record<string, unknown>) => {
      override = value;
    },
  };
}

it.each(['VERIFIED', 'REVOKED', 'EXPIRED'] as const)(
  'clears an issued Seller PIN after fresh server state becomes %s',
  async (codeState) => {
    const view = await sellerWithIssuedPin();
    view.changeReadiness({ codeState, canIssueCode: false });
    fireEvent.click(
      screen.getByRole('button', { name: 'Refresh pickup prerequisites' }),
    );
    await waitFor(() =>
      expect(screen.queryByText('654321')).not.toBeInTheDocument(),
    );
    expect(
      vi
        .mocked(vtFetch)
        .mock.calls.filter(([, options]) => options?.method === 'POST'),
    ).toHaveLength(1);
  },
);

it.each(['tripId', 'challengeId'] as const)(
  'clears an issued Seller PIN when its %s changes on a fresh read',
  async (field) => {
    const view = await sellerWithIssuedPin();
    view.changeReadiness({ [field]: '550e8400-e29b-41d4-a716-446655440099' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Refresh pickup prerequisites' }),
    );
    await waitFor(() =>
      expect(screen.queryByText('654321')).not.toBeInTheDocument(),
    );
    // Another successful refresh must not resurrect the retired private value.
    view.changeReadiness({});
    fireEvent.click(
      screen.getByRole('button', { name: 'Refresh pickup prerequisites' }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Refresh pickup prerequisites' }),
      ).toBeEnabled(),
    );
    expect(screen.queryByText('654321')).not.toBeInTheDocument();
  },
);

it.each(['userId', 'businessId'] as const)(
  'does not carry a Seller PIN to a different %s',
  async (field) => {
    const view = await sellerWithIssuedPin();
    view.rerender({ [field]: field === 'userId' ? 'user-b' : buyer });
    expect(screen.queryByText('654321')).not.toBeInTheDocument();
  },
);

it('expires an issued Seller PIN locally without automatically issuing another', async () => {
  await sellerWithIssuedPin();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 301000);
  try {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1100));
    });
    expect(screen.queryByText('654321')).not.toBeInTheDocument();
  } finally {
    clock.mockRestore();
  }
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.filter(([, options]) => options?.method === 'POST'),
  ).toHaveLength(1);
});

it('still resets versioned measured-cargo drafts when the same consignment revision changes', () => {
  const view = setup();
  measurements();
  view.rerender({
    cargo: {
      ...cargo,
      version: 3,
      cargoRequirements: {
        ...cargo.cargoRequirements,
        requiredBodyType: 'OPEN',
      },
    },
  });
  const legacy = screen.queryByRole('button', {
    name: 'Use actual measured totals instead (legacy capacity units)',
  });
  if (legacy) fireEvent.click(legacy);
  expect(screen.getByLabelText('Measured weight (kg)')).toHaveValue('');
  expect(screen.getByLabelText('Required body type (optional)')).toHaveValue(
    'OPEN',
  );
  expect(screen.getByLabelText(/I measured this cargo/)).not.toBeChecked();
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.some(([, options]) => options?.method === 'POST'),
  ).toBe(false);
});

it('does not discard a freshly issued PIN when an older readiness snapshot is delivered', async () => {
  const view = await sellerWithIssuedPin();
  act(() => {
    view.client.setQueryData(view.initialReadKey, view.beforeIssue);
  });
  // Hide digits until current server state is confirmed, but do not erase them
  // merely because a read from before issuance reported no challenge.
  await waitFor(() =>
    expect(screen.queryByText('654321')).not.toBeInTheDocument(),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh pickup prerequisites' }),
  );
  expect(await screen.findByText('654321')).toBeVisible();
  expect(
    vi
      .mocked(vtFetch)
      .mock.calls.filter(([, options]) => options?.method === 'POST'),
  ).toHaveLength(1);
  expect(
    JSON.stringify(
      view.client
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
    ),
  ).not.toContain('654321');
});

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConsignmentWeight } from './consignment-weight';
import { signedRupees, signedDecimal, type WeightSnapshot } from './service';
const mocks = vi.hoisted(() => ({
  viewer: 'buyer-user',
  status: 'authenticated',
  read: vi.fn(),
  proposePolicy: vi.fn(),
  approvePolicy: vi.fn(),
  proposeAdjustment: vi.fn(),
  approveAdjustment: vi.fn(),
  dispute: vi.fn(),
}));
vi.mock('./service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./service')>()),
  weightService: mocks,
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: mocks.viewer }, status: mocks.status }),
}));
const props = {
  consignmentId: 'cargo',
  businessId: 'buyer',
  buyerBusinessId: 'buyer',
  sellerBusinessId: 'seller',
  status: 'IN_TRANSIT',
};
function snapshot(): WeightSnapshot {
  return {
    policies: [],
    activePolicyId: null,
    measurements: [],
    agreements: [],
  };
}
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ConsignmentWeight {...props} />
      </QueryClientProvider>,
    ),
  };
}
function withMeasurements(): WeightSnapshot {
  return {
    ...snapshot(),
    measurements: [
      {
        id: 'load',
        consignment_id: 'cargo',
        kind: 'LOAD',
        planned_weight_kg: '100.000',
        actual_weight_kg: '90.000',
        planned_package_count: 10,
        actual_package_count: 9,
        status: 'REVIEW_REQUIRED',
        evidence_id: 'evidence-pickup',
        variance_note: 'Pickup shortage documented',
        created_at: '2026-12-11T00:00:00Z',
        items: [
          {
            order_item_id: 'line',
            planned_quantity: '10.0000',
            actual_quantity: '9.0000',
          },
        ],
        weight_assessment: {
          baseline_kind: 'ORDERED',
          baseline_weight_kg: '100.000',
          measured_weight_kg: '90.000',
          delta_weight_kg: '-10.000',
          delta_percent: '-10',
          classification: 'UNCONFIGURED',
          measurement_source: 'DRIVER_REPORTED',
          policy_id: null,
          policy_version: null,
          scale_precision_g: 1,
          gross_weight_kg: '95.000',
          tare_weight_kg: '5.000',
        },
      },
      {
        id: 'unload',
        consignment_id: 'cargo',
        kind: 'UNLOAD',
        planned_weight_kg: '90.000',
        actual_weight_kg: '85.000',
        planned_package_count: 9,
        actual_package_count: 8,
        status: 'REVIEW_REQUIRED',
        evidence_id: 'evidence-drop',
        created_at: '2026-12-11T01:00:00Z',
        items: [
          {
            order_item_id: 'line',
            planned_quantity: '9.0000',
            actual_quantity: '8.0000',
          },
        ],
        weight_assessment: {
          baseline_kind: 'LOADED',
          baseline_weight_kg: '90.000',
          measured_weight_kg: '85.000',
          delta_weight_kg: '-5.000',
          delta_percent: '-5.555',
          classification: 'ABOVE',
          measurement_source: 'DRIVER_REPORTED',
          policy_id: 'old-policy',
          policy_version: 2,
          scale_precision_g: 1,
          gross_weight_kg: null,
          tare_weight_kg: null,
        },
      },
    ],
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.viewer = 'buyer-user';
  mocks.status = 'authenticated';
  mocks.read.mockResolvedValue(snapshot());
});
afterEach(cleanup);
it('does not read another business or an expired session even with stale cached identity', async () => {
  mocks.status = 'unauthenticated';
  mount();
  expect(screen.getByText(/Sign in and select/)).toBeInTheDocument();
  expect(mocks.read).not.toHaveBeenCalled();
});
it('distinguishes unconfigured/no measurement from zero and requires explicit policy fields', async () => {
  mount();
  expect(
    await screen.findByText(/No jointly approved active tolerance/),
  ).toBeInTheDocument();
  expect(screen.getByText(/Delivered weight is unknown/)).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Propose tolerance policy' }),
  );
  await waitFor(() => expect(mocks.proposePolicy).not.toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText('Ordered-to-loaded basis points'), {
    target: { value: '150' },
  });
  fireEvent.change(screen.getByLabelText('Loaded-to-unloaded basis points'), {
    target: { value: '75' },
  });
  mocks.proposePolicy.mockResolvedValue({});
  fireEvent.click(
    screen.getByRole('button', { name: 'Propose tolerance policy' }),
  );
  await waitFor(() =>
    expect(mocks.proposePolicy).toHaveBeenCalledWith('cargo', {
      businessId: 'buyer',
      orderedToLoadedBp: 150,
      loadedToUnloadedBp: 75,
    }),
  );
});
it('shows separate ordered/pickup/transit baselines, signed partial unload and original evidence without financial inference', async () => {
  mocks.read.mockResolvedValue(withMeasurements());
  mount();
  const load = await screen.findByRole('article', { name: 'LOAD measurement' }),
    unload = screen.getByRole('article', { name: 'UNLOAD measurement' });
  expect(
    within(load).getByText(
      /Ordered baseline: 100.000 kg · Signed variance -10.000 kg/,
    ),
  ).toBeInTheDocument();
  expect(
    within(unload).getByText(
      /Actual loaded baseline: 90.000 kg · Signed variance -5.000 kg/,
    ),
  ).toBeInTheDocument();
  expect(within(unload).getByText(/Assessment policy v2/)).toBeInTheDocument();
  expect(within(load).getByText(/evidence-pickup/)).toBeInTheDocument();
  expect(
    within(load).getByText(/Pickup shortage documented/),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Even a jointly confirmed agreement does not move money/),
  ).toBeInTheDocument();
});
it('requires explicit consent to the exact pending policy and another owner signature', async () => {
  const data = snapshot();
  data.policies = [
    {
      id: 'policy',
      consignment_id: 'cargo',
      commodity_id: 'wheat',
      version: 3,
      ordered_to_loaded_bp: 100,
      loaded_to_unloaded_bp: 25,
      status: 'PENDING',
      buyer_approved_by: null,
      seller_approved_by: 'seller-owner',
      proposed_at: 'today',
      accepted_at: null,
    },
  ];
  mocks.read.mockResolvedValue(data);
  mount();
  const approve = await screen.findByRole('button', {
    name: 'Approve policy v3',
  });
  expect(approve).toBeDisabled();
  fireEvent.click(
    screen.getByRole('checkbox', { name: /I approve policy v3/ }),
  );
  expect(approve).toBeEnabled();
  mocks.approvePolicy.mockResolvedValue({});
  fireEvent.click(approve);
  await waitFor(() =>
    expect(mocks.approvePolicy).toHaveBeenCalledWith(
      'cargo',
      'policy',
      'buyer',
    ),
  );
});
it('resets policy consent when a different policy version arrives', async () => {
  const data = snapshot();
  data.policies = [
    {
      id: 'policy',
      consignment_id: 'cargo',
      commodity_id: 'wheat',
      version: 3,
      ordered_to_loaded_bp: 100,
      loaded_to_unloaded_bp: 25,
      status: 'PENDING',
      buyer_approved_by: null,
      seller_approved_by: 'seller-owner',
      proposed_at: 'today',
      accepted_at: null,
    },
  ];
  mocks.read.mockResolvedValue(data);
  mount();
  fireEvent.click(
    await screen.findByRole('checkbox', { name: /I approve policy v3/ }),
  );
  mocks.read.mockResolvedValue({
    ...data,
    policies: [
      {
        ...data.policies[0],
        id: 'next',
        version: 4,
        loaded_to_unloaded_bp: 50,
      },
    ],
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh weight records' }),
  );
  expect(
    await screen.findByRole('button', { name: 'Approve policy v4' }),
  ).toBeDisabled();
});
it('proposes exact signed paise against the measured event without inferred financial adjustment', async () => {
  mocks.read.mockResolvedValue(withMeasurements());
  mocks.proposeAdjustment.mockResolvedValue({});
  mount();
  const form = await screen.findByRole('form', {
    name: 'Propose adjustment for LOAD load',
  });
  fireEvent.change(within(form).getByLabelText('Signed INR paise'), {
    target: { value: '-900719925474099' },
  });
  fireEvent.change(within(form).getByLabelText('Adjustment reason'), {
    target: { value: 'Agreed pickup shortage adjustment' },
  });
  fireEvent.click(within(form).getByRole('button'));
  await waitFor(() =>
    expect(mocks.proposeAdjustment).toHaveBeenCalledWith('cargo', {
      businessId: 'buyer',
      loadEventId: 'load',
      amountMinor: '-900719925474099',
      reason: 'Agreed pickup shortage adjustment',
    }),
  );
});
it('keeps conflict errors visible after reloading and never claims successful approval', async () => {
  const data = withMeasurements();
  data.agreements = [
    {
      id: 'a',
      consignment_id: 'cargo',
      load_event_id: 'load',
      version: 2,
      amount_minor: '-25000',
      reason: 'Measured difference agreement',
      status: 'PROPOSED',
      buyer_approved_by: null,
      seller_approved_by: 'seller-owner',
      events: [],
    },
  ];
  mocks.read.mockResolvedValue(data);
  mocks.approveAdjustment.mockRejectedValue(
    Error('ADJUSTMENT_CLOSED: concurrently disputed'),
  );
  mount();
  fireEvent.click(
    await screen.findByRole('checkbox', { name: /I approve adjustment v2/ }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Approve adjustment v2' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'ADJUSTMENT_CLOSED',
  );
  expect(screen.queryByText(/Recorded by VT/)).not.toBeInTheDocument();
  expect(mocks.approveAdjustment).toHaveBeenCalledWith('cargo', 'a', 'buyer');
});
it('disputes a confirmed agreement with a required explicit note and preserves audit', async () => {
  const data = withMeasurements();
  data.agreements = [
    {
      id: 'a',
      consignment_id: 'cargo',
      load_event_id: 'load',
      version: 2,
      amount_minor: '-25000',
      reason: 'Measured difference agreement',
      status: 'CONFIRMED',
      buyer_approved_by: 'buyer-user',
      seller_approved_by: 'seller-owner',
      events: [
        {
          kind: 'CONFIRMED',
          business_id: 'buyer',
          note: 'Existing signed intent',
          created_at: 'today',
        },
      ],
    },
  ];
  mocks.read.mockResolvedValue(data);
  mocks.dispute.mockResolvedValue({});
  mount();
  const form = await screen.findByRole('form', { name: 'Dispute adjustment' });
  fireEvent.change(within(form).getByLabelText('Dispute reason'), {
    target: { value: 'The measured shortage needs rechecking' },
  });
  fireEvent.click(within(form).getByRole('button'));
  await waitFor(() =>
    expect(mocks.dispute).toHaveBeenCalledWith(
      'cargo',
      'a',
      'buyer',
      'The measured shortage needs rechecking',
    ),
  );
  expect(screen.getByText(/Existing signed intent/)).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Approve adjustment v2' }),
  ).not.toBeInTheDocument();
});
it('treats access/read failures as errors with retry instead of showing unconfigured policy or empty history', async () => {
  mocks.read.mockRejectedValue(Error('403 owner access denied'));
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('403');
  expect(
    screen.queryByText(/No jointly approved active/),
  ).not.toBeInTheDocument();
  mocks.read.mockResolvedValue(snapshot());
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh weight records' }),
  );
  expect(
    await screen.findByText(/No jointly approved active tolerance/),
  ).toBeInTheDocument();
});
it('disables new policy proposals after delivery without hiding measured history', async () => {
  mocks.read.mockResolvedValue(withMeasurements());
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ConsignmentWeight {...props} status="DELIVERED" />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByText(/cannot receive a new tolerance/),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('form', { name: 'Propose tolerance policy' }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('article', { name: 'UNLOAD measurement' }),
  ).toBeInTheDocument();
});
it('formats signed exact paise and null percentages without invented values', () => {
  expect(signedRupees('-900719925474099')).toBe('-₹90,07,19,92,54,740.99');
  expect(signedDecimal(null)).toBe('Unavailable');
  expect(signedDecimal('1.500')).toBe('+1.500');
});
it('resets drafts and Query scope when switching the selected participating business', async () => {
  const { client, rerender } = mount();
  const ordered = await screen.findByLabelText(
    'Ordered-to-loaded basis points',
  );
  fireEvent.change(ordered, { target: { value: '250' } });
  rerender(
    <QueryClientProvider client={client}>
      <ConsignmentWeight {...props} businessId="seller" />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Ordered-to-loaded basis points')).toHaveValue(
      '',
    ),
  );
  expect(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toEqual(
    expect.arrayContaining([
      ['consignment-weight', 'buyer-user', 'buyer', 'cargo'],
      ['consignment-weight', 'buyer-user', 'seller', 'cargo'],
    ]),
  );
});
it('does not fetch or expose financial forms for an unrelated selected business', () => {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ConsignmentWeight {...props} businessId="unrelated" />
    </QueryClientProvider>,
  );
  expect(mocks.read).not.toHaveBeenCalled();
  expect(screen.queryByRole('form')).not.toBeInTheDocument();
});

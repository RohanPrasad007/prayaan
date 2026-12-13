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
import { ConsignmentEway } from './consignment-eway';
import type { EwayRecord } from './service';
const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  decide: vi.fn(),
  intent: vi.fn(),
  upload: vi.fn(),
  complete: vi.fn(),
  cancel: vi.fn(),
  file: vi.fn(),
  viewer: 'actor-a:owner@example.test',
  business: '10000000-0000-4000-8000-000000000002',
  owner: true,
}));
vi.mock('@/features/contacts/contacts', () => ({
  useContactScope: () => ({
    viewer: mocks.viewer,
    businessId: mocks.business,
    owner: mocks.owner,
  }),
}));
vi.mock('./service', async (original) => ({
  ...(await original<typeof import('./service')>()),
  ewayService: {
    read: mocks.read,
    decide: mocks.decide,
    intent: mocks.intent,
    upload: mocks.upload,
    complete: mocks.complete,
    cancel: mocks.cancel,
    file: mocks.file,
  },
}));
const cargo = '10000000-0000-4000-8000-000000000001',
  seller = '10000000-0000-4000-8000-000000000002',
  buyer = '10000000-0000-4000-8000-000000000003',
  bill = '10000000-0000-4000-8000-000000000004';
const props = {
  consignmentId: cargo,
  sellerBusinessId: seller,
  buyerBusinessId: buyer,
  status: 'PLANNED',
};
const record: EwayRecord = {
  ...props,
  consignmentStatus: 'PLANNED',
  pickupStarted: false,
  gateEnabled: false,
  assignedVehicles: [],
  generators: [
    { businessId: seller, role: 'SELLER', name: 'Seller warehouse' },
    { businessId: buyer, role: 'BUYER', name: 'Buyer warehouse' },
  ],
  decision: {
    applicability: 'REQUIRED',
    version: 2,
    reason: 'Seller controlled applicability',
    generator_business_id: seller,
    generator_role: 'SELLER',
    generator_identifier: 'SELLER-ID',
  },
  bills: [],
  events: [],
  notice: 'Party supplied only',
};
function setup(data: EwayRecord = record) {
  mocks.read.mockResolvedValue(data);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <ConsignmentEway {...props} />
    </QueryClientProvider>
  );
  return { ...render(tree()), tree, client };
}
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mocks.business = seller;
  mocks.viewer = 'actor-a:owner@example.test';
  mocks.owner = true;
});
it('limits seller decisions to the selected Seller owner and separates Buyer and unrelated views', async () => {
  const view = setup();
  expect(
    await screen.findByRole('form', { name: 'Seller e-way applicability' }),
  ).toBeVisible();
  expect(screen.getByText(/gating is currently disabled/)).toBeVisible();
  mocks.business = buyer;
  view.rerender(view.tree());
  await screen.findByText(/Only this Seller business owner/);
  expect(
    screen.queryByRole('form', { name: 'Seller e-way applicability' }),
  ).toBeNull();
  expect(
    screen.queryByRole('form', { name: 'Supply portal-issued e-way evidence' }),
  ).toBeNull();
  mocks.business = 'unrelated-business';
  view.rerender(view.tree());
  expect(
    screen.queryByRole('region', { name: 'Party-issued e-way record' }),
  ).toBeNull();
});
it('sends a pinned explicit buyer-generator decision and guards duplicate submits', async () => {
  let resolve!: () => void;
  mocks.decide.mockImplementation(
    () => new Promise<void>((r) => (resolve = r)),
  );
  setup();
  await screen.findByLabelText('Authorized portal generator');
  fireEvent.change(screen.getByLabelText('Authorized portal generator'), {
    target: { value: `BUYER:${buyer}` },
  });
  fireEvent.change(
    screen.getByLabelText('Generator GSTIN / transporter identifier'),
    { target: { value: 'BUYER-ID' } },
  );
  fireEvent.change(
    screen.getByLabelText('Shipment-specific applicability reason'),
    { target: { value: 'Buyer authorized portal generator' } },
  );
  const button = screen.getByRole('button', {
    name: 'Record seller e-way decision',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(mocks.decide).toHaveBeenCalledTimes(1));
  expect(mocks.decide).toHaveBeenCalledWith(
    expect.objectContaining({ consignmentId: cargo }),
    expect.objectContaining({
      expectedVersion: 2,
      applicability: 'REQUIRED',
      generatorBusinessId: buyer,
      generatorRole: 'BUYER',
      generatorIdentifier: 'BUYER-ID',
    }),
  );
  await act(async () => resolve());
});
it('preserves a failed decision draft and blocks further writes until explicit refresh', async () => {
  mocks.decide.mockRejectedValue(Error('Seller permission denied'));
  setup();
  await screen.findByLabelText('Applicability');
  fireEvent.change(screen.getByLabelText('Applicability'), {
    target: { value: 'NOT_REQUIRED' },
  });
  fireEvent.change(
    screen.getByLabelText('Shipment-specific applicability reason'),
    { target: { value: 'Preserved shipment-specific reason' } },
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Record seller e-way decision' }),
  );
  await screen.findByText('Seller permission denied');
  expect(
    screen.getByLabelText('Shipment-specific applicability reason'),
  ).toHaveValue('Preserved shipment-specific reason');
  expect(
    screen.getByRole('button', { name: 'Record seller e-way decision' }),
  ).toBeDisabled();
  expect(mocks.decide).toHaveBeenCalledWith(expect.anything(), {
    applicability: 'NOT_REQUIRED',
    reason: 'Preserved shipment-specific reason',
    expectedVersion: 2,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh e-way record' }));
  await screen.findByText(/Current shipment e-way record reloaded/);
  expect(
    screen.getByRole('button', { name: 'Record seller e-way decision' }),
  ).toBeEnabled();
});
function uploadFields() {
  fireEvent.change(screen.getByLabelText('12-digit portal bill number'), {
    target: { value: '123456789012' },
  });
  fireEvent.change(screen.getByLabelText('Invoice reference'), {
    target: { value: 'CONTROLLED-INVOICE' },
  });
  const local = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  fireEvent.change(
    screen.getByLabelText('Portal issued time (your local timezone)'),
    { target: { value: local(new Date(Date.now() - 3600_000)) } },
  );
  fireEvent.change(
    screen.getByLabelText('Portal valid-until time (your local timezone)'),
    { target: { value: local(new Date(Date.now() + 86400_000)) } },
  );
  fireEvent.change(screen.getByLabelText('Portal vehicle registration'), {
    target: { value: 'GJ01AB1234' },
  });
  fireEvent.change(screen.getByLabelText(/Private portal evidence file/), {
    target: {
      files: [
        new File(['controlled synthetic fixture'], 'bill.pdf', {
          type: 'application/pdf',
        }),
      ],
    },
  });
  fireEvent.click(screen.getByRole('checkbox'));
}
it('retains one upload intent across failed transfer retry and completes only after file success', async () => {
  mocks.intent.mockResolvedValue({
    billId: bill,
    status: 'UPLOAD_PENDING',
    signedUploadUrl: 'in-memory-only',
  });
  mocks.upload
    .mockRejectedValueOnce(Error('Transfer interrupted'))
    .mockResolvedValue(undefined);
  mocks.complete.mockResolvedValue(undefined);
  setup();
  await screen.findByLabelText('12-digit portal bill number');
  uploadFields();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Upload portal evidence and record completion',
    }),
  );
  await screen.findByText('Transfer interrupted');
  expect(mocks.complete).not.toHaveBeenCalled();
  expect(screen.getByLabelText('12-digit portal bill number')).toHaveValue(
    '123456789012',
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Retry same private file upload' }),
  );
  await waitFor(() =>
    expect(mocks.complete).toHaveBeenCalledWith(
      expect.objectContaining({ consignmentId: cargo }),
      bill,
    ),
  );
  expect(mocks.intent).toHaveBeenCalledTimes(1);
  expect(mocks.upload).toHaveBeenCalledTimes(2);
});
it('does not blindly retry an unknown intent and allows pending completion after readback', async () => {
  mocks.intent.mockRejectedValue(Error('Unknown intent response'));
  setup();
  await screen.findByLabelText('12-digit portal bill number');
  uploadFields();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Upload portal evidence and record completion',
    }),
  );
  await screen.findByText(/Upload intent outcome is unknown/);
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(
    screen.getByRole('button', {
      name: 'Upload portal evidence and record completion',
    }),
  ).toBeDisabled();
  const pending = {
    id: bill,
    decision_version: 2,
    bill_number: '123456789012',
    invoice_reference: 'TEST',
    issued_at: new Date(Date.now() - 1000).toISOString(),
    valid_until: new Date(Date.now() + 86400_000).toISOString(),
    vehicle_number: 'GJ01AB1234',
    status: 'UPLOAD_PENDING' as const,
    submitted_by: 'actor-a',
    reviewed_by: null,
    review_note: null,
    reviewed_at: null,
    created_at: new Date().toISOString(),
  };
  mocks.read.mockResolvedValue({ ...record, bills: [pending] });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh e-way record' }));
  const complete = await screen.findByRole('button', {
    name: 'Check completion of pending bill 123456789012',
  });
  expect(
    screen.getByRole('button', {
      name: 'Upload portal evidence and record completion',
    }),
  ).toBeDisabled();
  fireEvent.click(complete);
  await waitFor(() => expect(mocks.complete).toHaveBeenCalledTimes(1));
  expect(mocks.intent).toHaveBeenCalledTimes(1);
});
it('pins an edited decision against background changes and hides prior account cache', async () => {
  const view = setup();
  await screen.findByLabelText('Shipment-specific applicability reason');
  fireEvent.change(
    screen.getByLabelText('Shipment-specific applicability reason'),
    { target: { value: 'Keep this pending draft' } },
  );
  await act(async () =>
    view.client.setQueryData(
      ['vendor', 'party-eway', mocks.viewer, seller, cargo],
      { ...record, decision: { ...record.decision, version: 3 } },
    ),
  );
  expect(
    screen.getByLabelText('Shipment-specific applicability reason'),
  ).toHaveValue('Keep this pending draft');
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Record seller e-way decision' }),
    ).toBeDisabled(),
  );
  let resolve!: (v: EwayRecord) => void;
  mocks.read.mockImplementation(
    () => new Promise<EwayRecord>((r) => (resolve = r)),
  );
  mocks.viewer = 'actor-b:another@example.test';
  view.rerender(view.tree());
  expect(screen.queryByDisplayValue('Keep this pending draft')).toBeNull();
  await act(async () =>
    resolve({ ...record, decision: { applicability: 'UNDECIDED' } }),
  );
  expect(screen.queryByDisplayValue('Keep this pending draft')).toBeNull();
});
it('keeps ordinary members and historical shipments read-only and displays expiry without claiming ready', async () => {
  mocks.owner = false;
  setup({
    ...record,
    consignmentStatus: 'DELIVERED',
    bills: [
      {
        id: bill,
        decision_version: 2,
        bill_number: '123456789012',
        invoice_reference: 'TEST',
        issued_at: new Date(0).toISOString(),
        valid_until: new Date(1).toISOString(),
        vehicle_number: 'GJ01AB1234',
        status: 'MANUALLY_REVIEWED',
        submitted_by: 'actor-a',
        reviewed_by: 'actor-b',
        review_note: 'Manual comparison only',
        reviewed_at: new Date(1).toISOString(),
        created_at: new Date(0).toISOString(),
      },
    ],
  });
  await screen.findByText(/EXPIRED — replacement required/);
  expect(
    screen.queryByRole('form', { name: 'Seller e-way applicability' }),
  ).toBeNull();
  expect(
    screen.queryByRole('form', { name: 'Supply portal-issued e-way evidence' }),
  ).toBeNull();
  expect(screen.getByText(/never government verified/)).toBeVisible();
});

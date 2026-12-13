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
import {
  BusinessContactEditor,
  DeliveryContactSelector,
  BookingContactEditor,
} from './contacts';
import { contactInput, normalizePhone, type ContactSnapshot } from './service';
const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  save: vi.fn(),
  booking: vi.fn(),
  business: 'business-a',
  email: 'owner@example.test',
  role: 'OWNER',
  capabilities: ['BUYER', 'SELLER'],
}));
vi.mock('./service', async (original) => ({
  ...(await original<typeof import('./service')>()),
  contactService: {
    readDefault: mocks.read,
    saveDefault: mocks.save,
    updateBooking: mocks.booking,
  },
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: 'account-a',
      email: mocks.email,
      phone: '+919876543210',
      contactPerson: 'Account owner',
      businesses: [
        {
          id: 'business-a',
          role: mocks.role,
          capabilities: mocks.capabilities,
        },
        { id: 'business-b', role: 'OWNER', capabilities: ['BUYER', 'SELLER'] },
      ],
    },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: mocks.business }),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mocks.business = 'business-a';
  mocks.email = 'owner@example.test';
  mocks.role = 'OWNER';
  mocks.capabilities = ['BUYER', 'SELLER'];
});
const saved = {
  contact_name: 'Warehouse dispatcher',
  phone_e164: '+919876543211',
  phone_verification: 'UNVERIFIED',
  updated_at: '2026-12-11T00:00:00.123456Z',
};
function show(child: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const ui = () => (
    <QueryClientProvider client={client}>{child}</QueryClientProvider>
  );
  return { ...render(ui()), ui, client };
}
it('normalizes operational numbers without replacing missing values or accepting malformed phone text', () => {
  expect(normalizePhone('09876543210')).toBe('+919876543210');
  expect(normalizePhone('+44 20 7946 0958')).toBe('+442079460958');
  expect(normalizePhone('call me')).toBeNull();
  expect(contactInput({ contactName: 'Receiver', contactPhone: '' })).toEqual({
    contactName: 'Receiver',
    contactPhone: null,
  });
  expect(() =>
    contactInput({ contactName: 'Receiver', contactPhone: '1234' }),
  ).toThrow();
});
it('prefills account suggestions but saves only after explicit owner action and confirms API readback', async () => {
  mocks.read.mockResolvedValue(null);
  mocks.save.mockImplementation(async () => {
    mocks.read.mockResolvedValue(saved);
    return saved;
  });
  show(<BusinessContactEditor kind="PICKUP" />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Set up pickup contact' }),
  );
  const name = await screen.findByLabelText('Operational contact name');
  expect(name).toHaveValue('Account owner');
  expect(mocks.save).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: saved.contact_name } });
  fireEvent.change(
    screen.getByLabelText('Operational contact phone (optional)'),
    { target: { value: saved.phone_e164 } },
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Save pickup business contact' }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Save pickup business contact' }),
  );
  expect(
    await screen.findByText(/Contact saved and read back/),
  ).toBeInTheDocument();
  expect(mocks.save).toHaveBeenCalledExactlyOnceWith(
    'business-a',
    'PICKUP',
    { contactName: saved.contact_name, contactPhone: saved.phone_e164 },
    null,
  );
});
it('retains network-failed drafts and refuses a background default revision without silent rebasing', async () => {
  mocks.read.mockResolvedValue(saved);
  mocks.save.mockRejectedValue(Error('Contact API unavailable'));
  const view = show(<BusinessContactEditor kind="PICKUP" />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Edit pickup contact' }),
  );
  const input = await screen.findByLabelText('Operational contact name');
  fireEvent.change(input, { target: { value: 'Evening dispatcher' } });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save pickup business contact' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Contact API unavailable',
  );
  expect(input).toHaveValue('Evening dispatcher');
  await act(async () => {
    view.client.setQueryData(
      [
        'vendor',
        'business-contact',
        'account-a:owner@example.test',
        'business-a',
        'PICKUP',
      ],
      { ...saved, updated_at: '2026-12-11T00:00:01.000000Z' },
    );
  });
  expect(
    await screen.findByText(/Contact changed while editing/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save pickup business contact' }),
  ).toBeDisabled();
  expect(mocks.save.mock.calls[0][3]).toBe(saved.updated_at);
});
it('keeps a saved missing phone missing and restricts default editing to owners', async () => {
  mocks.role = 'MEMBER';
  mocks.read.mockResolvedValue({
    ...saved,
    phone_e164: null,
    phone_verification: 'MISSING',
  });
  show(<BusinessContactEditor kind="DELIVERY" />);
  expect(
    await screen.findByText('No callable phone recorded'),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Save delivery business contact' }),
  ).not.toBeInTheDocument();
  expect(mocks.save).not.toHaveBeenCalled();
});
it('clears contact UI across business and account scopes while new reads are pending', async () => {
  mocks.read.mockResolvedValue(saved);
  const view = show(<BusinessContactEditor kind="PICKUP" />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Edit pickup contact' }),
  );
  await screen.findByLabelText('Operational contact phone (optional)');
  mocks.read.mockReturnValue(new Promise(() => {}));
  mocks.business = 'business-b';
  view.rerender(
    <QueryClientProvider client={view.client}>
      <BusinessContactEditor kind="PICKUP" />
    </QueryClientProvider>,
  );
  expect(screen.queryByDisplayValue(saved.phone_e164)).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Loading');
  mocks.email = 'other@example.test';
  view.rerender(
    <QueryClientProvider client={view.client}>
      <BusinessContactEditor kind="PICKUP" />
    </QueryClientProvider>,
  );
  expect(screen.queryByDisplayValue(saved.phone_e164)).not.toBeInTheDocument();
});
it('requires explicit receiver confirmation, normalizes alternate phones and invalidates consent on edit', async () => {
  mocks.read.mockResolvedValue(null);
  const change = vi.fn();
  show(<DeliveryContactSelector onChange={change} />);
  const name = await screen.findByLabelText('Receiver name');
  expect(change).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: 'Third-party receiver' } });
  fireEvent.change(screen.getByLabelText('Receiver phone (optional)'), {
    target: { value: '98765 43211' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm receiver for this booking' }),
  );
  await waitFor(() =>
    expect(change).toHaveBeenLastCalledWith({
      contactName: 'Third-party receiver',
      contactPhone: '+919876543211',
    }),
  );
  fireEvent.change(name, { target: { value: 'Another receiver' } });
  expect(change).toHaveBeenLastCalledWith(undefined);
  expect(mocks.save).not.toHaveBeenCalled();
});
it('preserves invalid receiver input and allows explicit missing-phone declaration without fake verification', async () => {
  mocks.read.mockResolvedValue(null);
  const change = vi.fn();
  show(<DeliveryContactSelector onChange={change} />);
  await screen.findByLabelText('Receiver name');
  fireEvent.change(screen.getByLabelText('Receiver phone (optional)'), {
    target: { value: 'broken-phone' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm receiver for this booking' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Use an India mobile',
  );
  expect(screen.getByLabelText('Receiver phone (optional)')).toHaveValue(
    'broken-phone',
  );
  expect(screen.getByLabelText('Receiver phone (optional)')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  expect(
    screen.getByLabelText('Receiver phone (optional)'),
  ).toHaveAccessibleDescription(
    /Use an India mobile or international phone number/,
  );
  expect(change).not.toHaveBeenCalledWith(
    expect.objectContaining({ contactPhone: expect.any(String) }),
  );
  fireEvent.change(screen.getByLabelText('Receiver phone (optional)'), {
    target: { value: '' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm receiver for this booking' }),
  );
  await waitFor(() =>
    expect(change).toHaveBeenLastCalledWith({
      contactName: 'Account owner',
      contactPhone: null,
    }),
  );
});
const snapshot = {
  contactName: 'Booked dispatcher',
  contactPhone: '+919876543211',
  contactRole: 'SELLER_PICKUP',
  contactSource: 'BUSINESS_DEFAULT',
  contactAvailability: 'AVAILABLE',
  contactPhoneVerification: 'UNVERIFIED',
  contactCapturedAt: '2026-12-11T00:00:00Z',
} satisfies ContactSnapshot;
it('retires a late default save after business switch without refetching or showing old-scope confirmation', async () => {
  mocks.read.mockResolvedValue(saved);
  let finish!: (value: typeof saved) => void;
  mocks.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = show(<BusinessContactEditor kind="PICKUP" />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Edit pickup contact' }),
  );
  fireEvent.change(screen.getByLabelText('Operational contact name'), {
    target: { value: 'Old business draft' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save pickup business contact' }),
  );
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  mocks.business = 'business-b';
  mocks.read.mockResolvedValue({
    ...saved,
    contact_name: 'New business lead',
    phone_e164: '+919876543212',
  });
  view.rerender(
    <QueryClientProvider client={view.client}>
      <BusinessContactEditor kind="PICKUP" />
    </QueryClientProvider>,
  );
  await screen.findByText('New business lead');
  const reads = mocks.read.mock.calls.length;
  await act(async () => {
    finish(saved);
  });
  expect(mocks.read).toHaveBeenCalledTimes(reads);
  expect(
    screen.queryByText(/Contact saved and read back/),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByDisplayValue('Old business draft'),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(saved.phone_e164)).not.toBeInTheDocument();
});
it('pins booked edits to the shipment version and keeps the original draft on a failed save', async () => {
  mocks.booking.mockRejectedValue(Error('Shipment changed; refresh'));
  const refreshed = vi.fn();
  show(
    <BookingContactEditor
      consignmentId="cargo"
      kind="PICKUP"
      value={snapshot}
      version={7}
      owner
      readValid
      onSaved={refreshed}
    />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Edit booked pickup contact' }),
  );
  const name = screen.getByLabelText('Operational contact name');
  fireEvent.change(name, { target: { value: 'Evening lead' } });
  fireEvent.click(
    screen.getByRole('button', { name: 'Update booked pickup contact' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Shipment changed',
  );
  expect(name).toHaveValue('Evening lead');
  expect(mocks.booking).toHaveBeenCalledWith(
    'cargo',
    'PICKUP',
    { contactName: 'Evening lead', contactPhone: snapshot.contactPhone },
    7,
  );
  expect(refreshed).not.toHaveBeenCalled();
});

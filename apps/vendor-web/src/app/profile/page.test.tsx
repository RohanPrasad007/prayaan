vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(state.search),
}));
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import ProfilePage from './page';
const state = vi.hoisted(() => ({
  search: '',
  userId: 'user-a',
  businessId: 'business-a',
  save: vi.fn(),
  refresh: vi.fn(),
  readContact: vi.fn(),
  saveContact: vi.fn(),
  phone: '',
  role: 'OWNER',
  capabilities: ['BUYER', 'SELLER'],
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: state.userId,
      contactPerson: 'Original person',
      phone: state.phone,
      email: 'profile@example.test',
      business: { id: state.businessId },
      businesses: [
        {
          id: state.businessId,
          role: state.role,
          capabilities: state.capabilities,
        },
      ],
    },
    refreshSession: state.refresh,
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: state.businessId }),
}));
vi.mock('@/lib/api-client', () => ({ vtFetch: state.save }));
vi.mock('@/features/reviews/business-reviews', () => ({
  BusinessReviews: () => null,
}));
vi.mock('@/features/contacts/service', async (original) => ({
  ...(await original<typeof import('@/features/contacts/service')>()),
  contactService: {
    readDefault: state.readContact,
    saveDefault: state.saveContact,
  },
}));
vi.mock('@/features/direct-bank/bank-beneficiary', () => ({
  BankBeneficiary: () => null,
}));
vi.mock('@/features/locations/business-gates', () => ({
  BusinessGates: () => (
    <section aria-label="Saved gates">Find an address</section>
  ),
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.userId = 'user-a';
  state.businessId = 'business-a';
  state.save.mockResolvedValue({});
  state.refresh.mockResolvedValue(undefined);
  state.phone = '';
  state.role = 'OWNER';
  state.capabilities = ['BUYER', 'SELLER'];
  state.readContact.mockReset().mockResolvedValue(null);
  state.saveContact.mockReset();
});

const pickup = {
  contact_name: 'Pickup lead',
  phone_e164: '+919876543211',
  phone_verification: 'UNVERIFIED',
  updated_at: '2026-12-12T00:00:00.123456Z',
};
const delivery = {
  ...pickup,
  contact_name: 'Delivery lead',
  phone_e164: '+919876543212',
};
it('shows saved onboarding operational contacts separately from an unset account phone and permits distinct edits', async () => {
  state.readContact.mockImplementation(async (_business, kind) =>
    kind === 'PICKUP' ? pickup : delivery,
  );
  show();
  expect(
    screen.getByRole('region', { name: 'Your account' }),
  ).toHaveTextContent('Account phone not set — sign-in uses email.');
  const p = within(
    screen.getByRole('region', { name: 'Business pickup contact' }),
  );
  const d = within(
    screen.getByRole('region', { name: 'Business delivery contact' }),
  );
  expect(await p.findByText(pickup.phone_e164)).toBeVisible();
  expect(await d.findByText(delivery.phone_e164)).toBeVisible();
  expect(p.queryByText(delivery.phone_e164)).not.toBeInTheDocument();
  expect(p.getByText('Pickup / dispatch contact')).toBeVisible();
  expect(d.getByText('Delivery receiver default')).toBeVisible();
  expect(
    p.getByText(/identity and reachability are not verified/),
  ).toBeVisible();
  expect(state.readContact).toHaveBeenCalledTimes(2);
  expect(state.saveContact).not.toHaveBeenCalled();
});
it('edits only the selected business contact, updates the shared summary and retains a contact draft when display name saves', async () => {
  state.phone = '+919876543210';
  state.readContact.mockResolvedValue(pickup);
  state.saveContact.mockImplementation(async (_b, _k, input) => {
    const updated = {
      ...pickup,
      contact_name: input.contactName,
      phone_e164: input.contactPhone,
      updated_at: '2026-12-12T01:00:00.123456Z',
    };
    state.readContact.mockResolvedValue(updated);
    return updated;
  });
  const view = show();
  const p = within(
    screen.getByRole('region', { name: 'Business pickup contact' }),
  );
  fireEvent.click(
    await p.findByRole('button', { name: 'Edit pickup contact' }),
  );
  fireEvent.change(p.getByLabelText('Operational contact name'), {
    target: { value: 'Evening dispatcher' },
  });
  submit();
  await screen.findByText('Profile saved.');
  view.rerender(<ProfilePage />);
  expect(p.getByLabelText('Operational contact name')).toHaveValue(
    'Evening dispatcher',
  );
  expect(
    screen.getByRole('region', { name: 'Your account' }),
  ).toHaveTextContent(state.phone);
  fireEvent.click(
    p.getByRole('button', { name: 'Save pickup business contact' }),
  );
  await p.findByText(/Contact saved and read back/);
  expect(p.getByText('Evening dispatcher')).toBeVisible();
  expect(state.saveContact).toHaveBeenCalledExactlyOnceWith(
    'business-a',
    'PICKUP',
    { contactName: 'Evening dispatcher', contactPhone: pickup.phone_e164 },
    pickup.updated_at,
  );
  expect(state.save).toHaveBeenCalledExactlyOnceWith(
    '/api/v1/me/profile',
    expect.objectContaining({
      body: JSON.stringify({ displayName: 'Updated person' }),
    }),
  );
  expect(state.phone).toBe('+919876543210');
});
it('distinguishes a failed contact lookup from a missing default and retries it explicitly', async () => {
  state.capabilities = ['SELLER'];
  state.readContact.mockRejectedValue(Error('Contact temporarily unavailable'));
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'does not mean your contact is missing',
  );
  expect(
    screen.queryByText(/No pickup business default is saved/),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Set up pickup contact' }),
  ).not.toBeInTheDocument();
  state.readContact.mockResolvedValue(null);
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Reload pickup contact and discard draft',
    }),
  );
  expect(
    await screen.findByText(/No pickup business default is saved/),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Set up pickup contact' }),
  ).toBeEnabled();
  expect(
    screen.queryByRole('region', { name: 'Business delivery contact' }),
  ).not.toBeInTheDocument();
});
it('shows Buyer-only defaults read-only for a member, without offering unauthorized mutations', async () => {
  state.capabilities = ['BUYER'];
  state.role = 'MEMBER';
  state.readContact.mockResolvedValue(delivery);
  show();
  expect(await screen.findByText(delivery.phone_e164)).toBeVisible();
  expect(
    screen.queryByRole('region', { name: 'Business pickup contact' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', {
      name: /Edit delivery contact|Save delivery business contact/,
    }),
  ).not.toBeInTheDocument();
  expect(state.saveContact).not.toHaveBeenCalled();
});
it('ignores late contact data and write completions after the authenticated actor/business boundary changes', async () => {
  state.capabilities = ['SELLER'];
  let finish!: (value: unknown) => void;
  state.readContact
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue(delivery);
  const view = show();
  await waitFor(() => expect(state.readContact).toHaveBeenCalledOnce());
  state.userId = 'user-b';
  state.businessId = 'business-b';
  view.rerender(<ProfilePage />);
  await screen.findByText(delivery.phone_e164);
  await act(async () => {
    finish(pickup);
  });
  expect(screen.queryByText(pickup.phone_e164)).not.toBeInTheDocument();
  expect(state.readContact).toHaveBeenLastCalledWith('business-b', 'PICKUP');
});
function show() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...render(<ProfilePage />, { wrapper }), client };
}
function submit() {
  fireEvent.change(screen.getByLabelText('Display name'), {
    target: { value: 'Updated person' },
  });
  fireEvent.submit(screen.getByLabelText('Display name').closest('form')!);
}
it('saves only server-confirmed profile changes through a scoped mutation', async () => {
  const view = show();
  submit();
  await screen.findByText('Profile saved.');
  expect(state.save).toHaveBeenCalledWith(
    '/api/v1/me/profile',
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ displayName: 'Updated person' }),
    }),
  );
  expect(
    view.client.getMutationCache().getAll()[0].options.mutationKey,
  ).toEqual(['vendor', 'profile', 'user-a', 'business-a']);
});
it('surfaces rejected writes without reporting success or refreshing auth', async () => {
  state.save.mockRejectedValue(new Error('Profile denied'));
  show();
  submit();
  expect(await screen.findByRole('alert')).toHaveTextContent('Profile denied');
  expect(state.refresh).not.toHaveBeenCalled();
  expect(screen.queryByText('Profile saved.')).not.toBeInTheDocument();
});
it('retires an old profile completion across a business/account switch', async () => {
  let finish!: (value: unknown) => void;
  state.save.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = show();
  submit();
  await waitFor(() => expect(state.save).toHaveBeenCalledOnce());
  state.userId = 'user-b';
  state.businessId = 'business-b';
  view.rerender(<ProfilePage />);
  finish({});
  await waitFor(() => expect(view.client.isMutating()).toBe(0));
  expect(state.refresh).not.toHaveBeenCalled();
  expect(screen.queryByText('Profile saved.')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Display name')).toHaveValue('Original person');
});

it('keeps location setup focused and links to normal account management', async () => {
  state.search = 'setup=gates';
  try {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProfilePage />
      </QueryClientProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'Set up your locations' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Account setup progress')).toBeInTheDocument();
    expect(screen.getAllByRole('region', { name: 'Saved gates' })).toHaveLength(
      1,
    );
    expect(
      screen.getByRole('link', { name: 'Go to workspace' }),
    ).toHaveAttribute('href', '/dashboard');
    expect(
      screen.queryByRole('heading', { name: 'Your account' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Manage profile & contacts' }),
    ).toHaveAttribute('href', '/profile');
  } finally {
    state.search = '';
  }
});

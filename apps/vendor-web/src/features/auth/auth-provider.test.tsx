import { StrictMode, useState, useEffect } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './auth-context';
import { VendorQueryProvider } from '@/features/query/query-provider';
import {
  WorkspaceProvider,
  useWorkspace,
} from '@/features/workspace/workspace-context';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { vtFetch, getActiveBusinessId } from '@/lib/api-client';
import {
  retireVendorRequests,
  notifyVendorSessionLost,
  vendorSessionGeneration,
} from '@/lib/session-boundary';
import type { MeResponse } from '@/services/api/auth-api.service';

const mocks = vi.hoisted(() => ({
  getMe: vi.fn(),
  verifyOtp: vi.fn(),
  signOut: vi.fn(),
  sendOtp: vi.fn(),
  onboard: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  pathname: '/orders',
}));
vi.mock('@/services/api/auth-api.service', () => ({ authApiService: mocks }));
vi.mock('./connected-onboarding', () => ({
  completeConnectedOnboarding: mocks.onboard,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
const first = '11111111-1111-4111-8111-111111111111',
  second = '22222222-2222-4222-8222-222222222222';
function person(
  id = 'person-a',
  businessId = first,
  name = 'Vendor A',
): MeResponse {
  return {
    userId: id,
    email: `${id}@example.test`,
    phoneNumber: id === 'person-a' ? '+919999999999' : null,
    profile: null,
    businesses: [
      {
        id: businessId,
        public_ref: 'B',
        name,
        kind: 'VENDOR',
        status: 'ACTIVE',
        role: 'MEMBER',
        capabilities: ['SELLER'],
      },
    ],
    vendorContext: {
      app: 'vendor',
      userId: id,
      displayName: id,
      state: 'READY',
      context: { businessId, businessName: name, capabilities: ['SELLER'] },
      choices: [],
    },
  };
}
let auth!: ReturnType<typeof useAuth>;
let queryClient!: QueryClient;
function Probe() {
  const currentAuth = useAuth();
  const client = useQueryClient();
  useEffect(() => {
    queryClient = client;
  }, [client]);
  useEffect(() => {
    auth = currentAuth;
  }, [currentAuth]);
  const workspace = useWorkspace();
  const [draft, setDraft] = useState('');
  return (
    <section aria-label="Private probe">
      <output aria-label="Account">
        {currentAuth.user?.businessName}:{workspace.currentUser.phone}:
        {workspace.activeBusinessId}:{workspace.activeWorkspace}
      </output>
      <input
        aria-label="Private draft"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <button
        type="button"
        onClick={() => void currentAuth.signOut().catch(() => undefined)}
      >
        Probe sign-out
      </button>
    </section>
  );
}
function tree() {
  return (
    <AuthProvider>
      <VendorQueryProvider>
        <WorkspaceProvider>
          <Probe />
        </WorkspaceProvider>
      </VendorQueryProvider>
    </AuthProvider>
  );
}
beforeEach(() => {
  mocks.pathname = '/orders';
  vi.resetAllMocks();
  localStorage.clear();
  retireVendorRequests();
  mocks.getMe.mockResolvedValue(person());
  mocks.signOut.mockResolvedValue(undefined);
});
it('keeps public catalogue available after a failed identity read without authorizing cached data', async () => {
  mocks.pathname = '/catalogue';
  mocks.getMe.mockRejectedValue(new Error('Identity unavailable'));
  render(tree());
  await screen.findByText('Identity unavailable');
  expect(screen.getByRole('region', { name: 'Private probe' })).toBeVisible();
  expect(getActiveBusinessId()).toBe('');
  expect(auth.user).toBeNull();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
  vi.unstubAllGlobals();
  retireVendorRequests();
});

it('restores only validated identity and allowed transaction mode in React Strict Mode', async () => {
  render(<StrictMode>{tree()}</StrictMode>);
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor A'),
  );
  expect(screen.getByLabelText('Account')).toHaveTextContent(`${first}:SELLER`);
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
  expect(getActiveBusinessId()).toBe(first);
});
it('does not restore cached identity after429 and recovers through explicit retry', async () => {
  vi.useFakeTimers();
  localStorage.setItem('vt_auth_user', JSON.stringify(person()));
  mocks.getMe.mockRejectedValueOnce(
    Object.assign(Error('Rate limit'), { status: 429 }),
  );
  await act(async () => {
    render(tree());
  });
  expect(screen.getByRole('alert')).toHaveTextContent(
    'temporarily rate limited',
  );
  expect(getActiveBusinessId()).toBe('');
  expect(
    screen.getByRole('region', { name: 'Private probe', hidden: true }),
  ).not.toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Retry Vendor context' }),
  ).toBeDisabled();
  expect(mocks.getMe).toHaveBeenCalledOnce();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30_000);
  });
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry Vendor context' }),
    );
  });
  expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor A');
});
it('requires one authorized ambiguity choice without selecting the first membership', async () => {
  const me = person();
  mocks.getMe
    .mockResolvedValueOnce({
      ...me,
      vendorContext: {
        ...me.vendorContext!,
        state: 'AMBIGUOUS',
        context: null,
        choices: [
          me.vendorContext!.context!,
          {
            businessId: second,
            businessName: 'Chosen Vendor',
            capabilities: ['BUYER'],
          },
        ],
      },
    })
    .mockResolvedValue(person('person-a', second, 'Chosen Vendor'));
  render(tree());
  fireEvent.click(await screen.findByRole('button', { name: 'Chosen Vendor' }));
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Chosen Vendor'),
  );
  expect(mocks.getMe).toHaveBeenLastCalledWith(second);
  expect(getActiveBusinessId()).toBe(second);
});
it('keeps denied access distinct from onboarding and clears private authority', async () => {
  const me = person();
  mocks.getMe.mockResolvedValue({
    ...me,
    vendorContext: {
      ...me.vendorContext!,
      state: 'ACCESS_DENIED',
      context: null,
    },
  });
  render(tree());
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'not a new-business onboarding state',
  );
  expect(mocks.replace).not.toHaveBeenCalled();
  expect(getActiveBusinessId()).toBe('');
});
it('routes genuine onboarding without adopting a Fleet or saved business ID', async () => {
  const me = person();
  mocks.getMe.mockResolvedValue({
    ...me,
    businesses: [
      {
        ...me.businesses[0],
        kind: 'FLEET_OWNER',
        capabilities: ['FLEET_OPERATOR'],
      },
    ],
    vendorContext: {
      ...me.vendorContext!,
      state: 'ONBOARDING_REQUIRED',
      context: null,
    },
  });
  render(tree());
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/onboarding'),
  );
  expect(auth.user?.business).toBeUndefined();
  expect(getActiveBusinessId()).toBe('');
});
it('keeps pending background resolution usable without retiring the same authorized draft or request generation', async () => {
  render(tree());
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor A'),
  );
  fireEvent.change(screen.getByLabelText('Private draft'), {
    target: { value: 'Keep authorized draft' },
  });
  let resolve!: (value: MeResponse) => void;
  mocks.getMe.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const before = vendorSessionGeneration();
  fireEvent(window, new Event('focus'));
  fireEvent(window, new Event('focus'));
  fireEvent(document, new Event('visibilitychange'));
  expect(screen.getByLabelText('Private draft')).toBeVisible();
  expect(
    screen.queryByRole('region', { name: 'Vendor account resolution' }),
  ).toBeNull();
  expect(vendorSessionGeneration()).toBe(before);
  expect(getActiveBusinessId()).toBe(first);
  expect(mocks.getMe).toHaveBeenCalledTimes(2);
  await act(async () => resolve(person()));
  await waitFor(() =>
    expect(screen.getByLabelText('Private draft')).toBeVisible(),
  );
  expect(screen.getByLabelText('Private draft')).toHaveValue(
    'Keep authorized draft',
  );
  expect(vendorSessionGeneration()).toBe(before);
});
it('coalesces completed focus events from seven isolated account providers and refreshes again after five seconds', async () => {
  await act(async () => {
    render(
      <>
        {Array.from({ length: 7 }, (_, index) => (
          <AuthProvider key={index}>
            <span>context {index}</span>
          </AuthProvider>
        ))}
      </>,
    );
  });
  expect(mocks.getMe).toHaveBeenCalledTimes(7);
  await act(async () => {
    fireEvent(window, new Event('focus'));
  });
  expect(mocks.getMe).toHaveBeenCalledTimes(14);
  for (let i = 0; i < 4; i++)
    await act(async () => {
      fireEvent(window, new Event('focus'));
      fireEvent(document, new Event('visibilitychange'));
    });
  expect(mocks.getMe).toHaveBeenCalledTimes(14);
  const later = Date.now() + 5000;
  vi.spyOn(Date, 'now').mockReturnValue(later);
  await act(async () => {
    fireEvent(window, new Event('focus'));
  });
  expect(mocks.getMe).toHaveBeenCalledTimes(21);
});
it('preserves mounted Vendor drafts and query scope during throttling while hiding them until authoritative recovery', async () => {
  render(tree());
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
  vi.useFakeTimers();
  fireEvent.change(screen.getByLabelText('Private draft'), {
    target: { value: 'Keep this draft' },
  });
  const input = screen.getByLabelText('Private draft'),
    cache = queryClient;
  cache.setQueryData(['private'], 'retained');
  mocks.getMe.mockRejectedValueOnce(
    Object.assign(Error('limited'), { status: 429, retryAfterSeconds: 10 }),
  );
  await act(async () => {
    fireEvent(window, new Event('focus'));
  });
  expect(input).not.toBeVisible();
  expect(input).toHaveValue('Keep this draft');
  expect(queryClient).toBe(cache);
  expect(getActiveBusinessId()).toBe('');
  await act(async () => {
    fireEvent(window, new Event('focus'));
  });
  expect(mocks.getMe).toHaveBeenCalledTimes(2);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10000);
  });
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry Vendor context' }),
    );
  });
  expect(screen.getByLabelText('Private draft')).toBe(input);
  expect(input).toBeVisible();
  expect(input).toHaveValue('Keep this draft');
  expect(getActiveBusinessId()).toBe(first);
});
it.each(['changed', 'revoked'])(
  'discards retained Vendor draft when recovery reports a %s identity',
  async (outcome) => {
    render(tree());
    await waitFor(() => expect(auth.user?.id).toBe('person-a'));
    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText('Private draft'), {
      target: { value: 'Secret old draft' },
    });
    mocks.getMe.mockRejectedValueOnce(
      Object.assign(Error('limited'), { status: 429, retryAfterSeconds: 5 }),
    );
    await act(async () => {
      fireEvent(window, new Event('focus'));
    });
    mocks.getMe.mockResolvedValueOnce(
      outcome === 'changed' ? person('person-b', second, 'Vendor B') : null,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Retry Vendor context' }),
      );
    });
    expect(screen.getByLabelText('Private draft')).toHaveValue('');
    expect(auth.user?.id ?? null).toBe(
      outcome === 'changed' ? 'person-b' : null,
    );
    expect(getActiveBusinessId()).toBe(outcome === 'changed' ? second : '');
  },
);
it('clears old company, phone, private Query subtree and drafts on account replacement', async () => {
  render(tree());
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor A'),
  );
  fireEvent.change(screen.getByLabelText('Private draft'), {
    target: { value: 'Private A' },
  });
  mocks.getMe.mockResolvedValue(person('person-b', first, 'Vendor B'));
  fireEvent(window, new Event('focus'));
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor B'),
  );
  expect(screen.getByLabelText('Account')).not.toHaveTextContent(
    '+919999999999',
  );
  expect(auth.user?.id).toBe('person-b');
  expect(screen.getByLabelText('Private draft')).toHaveValue('');
  expect(getActiveBusinessId()).toBe(first);
});
it('clears immediately on sign-out, blocks focus restoration after failure and supports revoke retry', async () => {
  render(tree());
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor A'),
  );
  let reject!: (value: Error) => void;
  mocks.signOut.mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Probe sign-out' }));
  expect(getActiveBusinessId()).toBe('');
  expect(screen.getByText('Signing out of Vendor...')).toBeVisible();
  await act(async () => reject(Error('Offline')));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'sign-out could not be confirmed',
  );
  fireEvent(window, new Event('focus'));
  expect(mocks.getMe).toHaveBeenCalledTimes(1);
  fireEvent.click(
    screen.getByRole('button', { name: 'Retry Vendor sign-out' }),
  );
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/'));
  expect(mocks.signOut).toHaveBeenCalledTimes(2);
});
it('ignores a cold restore that finishes after an explicit new OTP login', async () => {
  let restore!: (value: MeResponse) => void;
  mocks.getMe.mockImplementationOnce(
    () =>
      new Promise((done) => {
        restore = done;
      }),
  );
  mocks.verifyOtp.mockResolvedValue({
    me: person('person-b', second, 'Vendor B'),
  });
  render(tree());
  await act(async () => {
    await auth.verifyOtp('person-b@example.test', '123456');
  });
  await act(async () => restore(person()));
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor B'),
  );
  expect(getActiveBusinessId()).toBe(second);
});

it('retires private state immediately when the protected API reports session loss', async () => {
  render(tree());
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent('Vendor A'),
  );
  act(() => notifyVendorSessionLost(vendorSessionGeneration()));
  expect(getActiveBusinessId()).toBe('');
  expect(auth.user).toBeNull();
  expect(localStorage.getItem('vt_auth_user')).toBeNull();
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith(
      '/login?reason=expired&redirect=%2Forders',
    ),
  );
});

it('focus during an active mutation preserves one request, its idempotency key and the private Query cache', async () => {
  render(tree());
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
  const cache = queryClient;
  cache.setQueryData(['private-write'], { pending: true });
  let release!: (value: Response) => void;
  const request = vi.fn(
    (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        release = resolve;
      }),
  );
  vi.stubGlobal('fetch', request);
  const before = vendorSessionGeneration();
  const pending = vtFetch('/api/v1/controlled-action', {
    method: 'POST',
    idempotencyKey: 'controlled-existing-key',
    body: JSON.stringify({ quantity: 5 }),
  });
  fireEvent(window, new Event('focus'));
  await waitFor(() => expect(mocks.getMe).toHaveBeenCalledTimes(2));
  await act(async () => {});
  expect(queryClient).toBe(cache);
  expect(cache.getQueryData(['private-write'])).toEqual({ pending: true });
  expect(vendorSessionGeneration()).toBe(before);
  release(
    new Response(JSON.stringify({ data: { saved: true } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );
  await expect(pending).resolves.toEqual({ data: { saved: true } });
  expect(request).toHaveBeenCalledTimes(1);
  expect(
    new Headers(request.mock.calls[0]![1]?.headers).get('Idempotency-Key'),
  ).toBe('controlled-existing-key');
});

for (const boundary of [
  'capability',
  'membership role',
  'membership status',
  'business',
]) {
  it(`retires and remounts private state on actual ${boundary} changes even when focus initiated the check`, async () => {
    render(tree());
    await waitFor(() => expect(auth.user?.id).toBe('person-a'));
    fireEvent.change(screen.getByLabelText('Private draft'), {
      target: { value: 'Old authorized draft' },
    });
    const before = vendorSessionGeneration(),
      cache = queryClient;
    cache.setQueryData(['private'], { old: true });
    const next = person('person-a', boundary === 'business' ? second : first);
    if (boundary === 'capability') {
      next.vendorContext!.context!.capabilities = ['BUYER'];
      next.businesses[0]!.capabilities = ['BUYER'];
    }
    if (boundary === 'membership role') next.businesses[0]!.role = 'OWNER';
    if (boundary === 'membership status')
      next.businesses[0]!.status = 'SUSPENDED';
    mocks.getMe.mockResolvedValue(next);
    fireEvent(window, new Event('focus'));
    await waitFor(() =>
      expect(vendorSessionGeneration()).toBeGreaterThan(before),
    );
    expect(screen.getByLabelText('Private draft')).toHaveValue('');
    expect(queryClient).not.toBe(cache);
    expect(queryClient.getQueryData(['private'])).toBeUndefined();
  });
}

it('renames and reordered membership/capability metadata do not retire unchanged authorization', async () => {
  const initial = person();
  initial.vendorContext!.context!.capabilities = ['BUYER', 'SELLER'];
  initial.businesses[0]!.capabilities = ['BUYER', 'SELLER'];
  mocks.getMe.mockResolvedValue(initial);
  render(tree());
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
  fireEvent.change(screen.getByLabelText('Private draft'), {
    target: { value: 'Draft survives metadata' },
  });
  const before = vendorSessionGeneration(),
    cache = queryClient;
  const next = structuredClone(initial);
  next.vendorContext!.displayName = 'Renamed person';
  next.vendorContext!.context!.businessName = 'Renamed company';
  next.vendorContext!.context!.capabilities.reverse();
  next.businesses[0]!.capabilities.reverse();
  mocks.getMe.mockResolvedValue(next);
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() =>
    expect(screen.getByLabelText('Account')).toHaveTextContent(
      'Renamed company',
    ),
  );
  expect(vendorSessionGeneration()).toBe(before);
  expect(queryClient).toBe(cache);
  expect(screen.getByLabelText('Private draft')).toHaveValue(
    'Draft survives metadata',
  );
});

it('failed background validation fails closed with explicit retry, rather than validating cached authority', async () => {
  render(tree());
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
  mocks.getMe.mockRejectedValueOnce(Error('Background identity unavailable'));
  fireEvent(window, new Event('focus'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Background identity unavailable',
  );
  // Probe mirrors context in a passive effect, after the alert DOM commits.
  await waitFor(() => expect(auth.user).toBeNull());
  expect(getActiveBusinessId()).toBe('');
  expect(
    screen.getByRole('region', { name: 'Private probe', hidden: true }),
  ).not.toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Retry Vendor context' }));
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
});

it('a slow background reply cannot restore private state after logout', async () => {
  render(tree());
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
  let finish!: (value: MeResponse) => void;
  mocks.getMe.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  fireEvent(window, new Event('focus'));
  fireEvent.click(screen.getByRole('button', { name: 'Probe sign-out' }));
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/'));
  await act(async () => finish(person()));
  expect(auth.user).toBeNull();
  expect(getActiveBusinessId()).toBe('');
});

it('failed validation stays blocked during a focus-driven retry until authority is actually confirmed', async () => {
  render(tree());
  await waitFor(() => expect(auth.user?.id).toBe('person-a'));
  mocks.getMe.mockRejectedValueOnce(Error('Validation failed'));
  fireEvent(window, new Event('focus'));
  await screen.findByText('Validation failed');
  let finish!: (value: MeResponse) => void;
  mocks.getMe.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const later = Date.now() + 5000;
  vi.spyOn(Date, 'now').mockReturnValue(later);
  fireEvent(window, new Event('focus'));
  expect(
    screen.getByRole('region', { name: 'Private probe', hidden: true }),
  ).not.toBeVisible();
  expect(
    screen.getByText('Resolving your authorized Vendor workspace...'),
  ).toBeVisible();
  await act(async () => finish(person()));
  expect(screen.getByRole('region', { name: 'Private probe' })).toBeVisible();
});
it('known anonymous OTP page remains mounted and does not retire requests on focus', async () => {
  mocks.pathname = '/login';
  mocks.getMe.mockResolvedValue(null);
  render(tree());
  await waitFor(() => expect(auth.status).toBe('unauthenticated'));
  fireEvent.change(screen.getByLabelText('Private draft'), {
    target: { value: 'pending-mailbox@example.test' },
  });
  const before = vendorSessionGeneration();
  let finish!: (value: null) => void;
  mocks.getMe.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  fireEvent(window, new Event('focus'));
  expect(screen.getByLabelText('Private draft')).toBeVisible();
  expect(
    screen.queryByRole('region', { name: 'Vendor account resolution' }),
  ).toBeNull();
  await act(async () => finish(null));
  expect(screen.getByLabelText('Private draft')).toHaveValue(
    'pending-mailbox@example.test',
  );
  expect(vendorSessionGeneration()).toBe(before);
});

it('explicit workspace selection supersedes a slow background check and cannot be reverted by its late reply', async () => {
  const ambiguous = person();
  ambiguous.vendorContext = {
    ...ambiguous.vendorContext!,
    state: 'AMBIGUOUS',
    context: null,
    choices: [
      ambiguous.vendorContext!.context!,
      {
        businessId: second,
        businessName: 'Choose Second',
        capabilities: ['BUYER'],
      },
    ],
  };
  mocks.getMe.mockResolvedValueOnce(ambiguous);
  render(tree());
  await screen.findByRole('button', { name: 'Choose Second' });
  let finish!: (value: MeResponse) => void;
  mocks.getMe.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  fireEvent(window, new Event('focus'));
  mocks.getMe.mockResolvedValueOnce(
    person('person-a', second, 'Chosen Vendor'),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Choose Second' }));
  await waitFor(() => expect(getActiveBusinessId()).toBe(second));
  await act(async () => finish(ambiguous));
  expect(getActiveBusinessId()).toBe(second);
  expect(screen.getByLabelText('Account')).toHaveTextContent('Chosen Vendor');
});

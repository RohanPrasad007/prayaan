import { renderFleetLanguage as render } from './render-fleet-language';
import { useEffect, useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { authService } from '@/services/auth.service';
import type { AuthSession } from '@/repositories/auth.repository';
import { readyFleetFixture } from './fixtures/fleet-identity';

const businessA = '11111111-1111-4111-8111-111111111111';
const businessB = '22222222-2222-4222-8222-222222222222';
const session = (actor = 'actor-a', business = businessA): AuthSession => ({
  userId: actor,
  user: { userId: actor },
  phone: '',
  email: 'operator@example.test',
  token: 'session-cookie',
  active: true,
  signedInAt: new Date().toISOString(),
  fleetContext: readyFleetFixture(
    actor,
    business,
    business === businessA ? 'Fleet A' : 'Fleet B',
  ),
});
const success = (data = session()) => ({
  success: true,
  data,
  timestamp: new Date().toISOString(),
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const mounts = vi.fn(),
  unmounts = vi.fn();
function Draft() {
  const [draft, setDraft] = useState('');
  useEffect(() => {
    mounts();
    return () => {
      unmounts();
    };
  }, []);
  return (
    <input
      aria-label="Unsaved registration"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
    />
  );
}
function Controls() {
  const auth = useAuth();
  return (
    <>
      <button
        onClick={() => {
          void auth.signOut().catch(() => {});
        }}
      >
        Log out
      </button>
      <button onClick={() => auth.setSession(session('actor-b', businessB))}>
        New verified login
      </button>
      <button
        onClick={() => {
          void auth.resolveSession(businessB);
        }}
      >
        Switch workspace
      </button>
      <ProtectedRoute>
        <Draft />
      </ProtectedRoute>
    </>
  );
}
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const boundary = vi.fn(() => {
    client.clear();
  });
  render(
    <QueryClientProvider client={client}>
      <AuthProvider onSessionBoundary={boundary}>
        <MemoryRouter>
          <Controls />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { client, boundary };
}
beforeEach(() => {
  vi.restoreAllMocks();
  mounts.mockClear();
  unmounts.mockClear();
  localStorage.clear();
  sessionStorage.clear();
});
it('shows cold initialization, then preserves mounted forms/cache during coalesced slow focus checks and unchanged identity', async () => {
  const cold = deferred<ReturnType<typeof success>>();
  const focus = deferred<ReturnType<typeof success>>();
  const read = vi
    .spyOn(authService, 'resolveSession')
    .mockReturnValueOnce(cold.promise)
    .mockReturnValueOnce(focus.promise);
  const { client, boundary } = setup();
  expect(
    screen.getByTestId('initial-session-loading-screen'),
  ).toBeInTheDocument();
  fireEvent(window, new Event('focus'));
  expect(read).toHaveBeenCalledTimes(1);
  await act(async () => {
    cold.resolve(success());
    await cold.promise;
  });
  const input = screen.getByRole('textbox', { name: 'Unsaved registration' });
  fireEvent.change(input, { target: { value: 'MH12 draft' } });
  client.setQueryData(['private', businessA], { preserved: true });
  const calls = boundary.mock.calls.length;
  fireEvent(window, new Event('focus'));
  fireEvent(window, new Event('focus'));
  fireEvent(document, new Event('visibilitychange'));
  expect(read).toHaveBeenCalledTimes(2);
  expect(
    screen.queryByTestId('initial-session-loading-screen'),
  ).not.toBeInTheDocument();
  expect(input).toHaveValue('MH12 draft');
  expect(client.getQueryData(['private', businessA])).toEqual({
    preserved: true,
  });
  await act(async () => {
    focus.resolve(
      success({
        ...session(),
        signedInAt: '2030-01-01',
        fleetContext: {
          ...session().fleetContext!,
          displayName: 'Updated name',
        },
      }),
    );
    await focus.promise;
  });
  expect(screen.getByRole('textbox')).toBe(input);
  expect(input).toHaveValue('MH12 draft');
  expect(boundary).toHaveBeenCalledTimes(calls);
  expect(mounts).toHaveBeenCalledTimes(1);
  expect(unmounts).not.toHaveBeenCalled();
});
it.each(['account', 'workspace', 'permission'] as const)(
  'retires private state and old form on an actual %s boundary',
  async (kind) => {
    const changed = session(
      kind === 'account' ? 'actor-b' : 'actor-a',
      kind === 'workspace' ? businessB : businessA,
    );
    if (kind === 'permission')
      changed.fleetContext = {
        ...changed.fleetContext!,
        state: 'ACCESS_DENIED',
        context: null,
      };
    vi.spyOn(authService, 'resolveSession')
      .mockResolvedValueOnce(success())
      .mockResolvedValueOnce(success(changed));
    const { client, boundary } = setup();
    await screen.findByRole('textbox');
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'private A' },
    });
    client.setQueryData(['private', businessA], 'private A');
    const calls = boundary.mock.calls.length;
    await act(async () => {
      fireEvent(window, new Event('focus'));
    });
    expect(client.getQueryData(['private', businessA])).toBeUndefined();
    expect(boundary).toHaveBeenCalledTimes(calls + 1);
    expect(unmounts).toHaveBeenCalledTimes(1);
    if (kind === 'permission') {
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(
        'no active Fleet membership',
      );
    } else expect(screen.getByRole('textbox')).toHaveValue('');
  },
);
it.each([true, false])(
  'fails closed with explicit recovery after a failed background check (retryable=%s)',
  async (retryable) => {
    vi.spyOn(authService, 'resolveSession')
      .mockResolvedValueOnce(success())
      .mockResolvedValueOnce({
        success: false,
        data: null,
        error: 'Identity unavailable',
        retryable,
        isExpired: !retryable,
        timestamp: '',
      });
    const { client } = setup();
    await screen.findByRole('textbox');
    client.setQueryData(['private'], 'secret');
    await act(async () => {
      fireEvent(window, new Event('focus'));
    });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(client.getQueryData(['private'])).toBeUndefined();
    if (retryable)
      expect(
        screen.getByRole('button', { name: 'Retry Fleet identity' }),
      ).toBeInTheDocument();
  },
);
it.each(['logout', 'login', 'workspace'] as const)(
  'ignores late focus success after explicit %s',
  async (action) => {
    const focus = deferred<ReturnType<typeof success>>();
    const read = vi
      .spyOn(authService, 'resolveSession')
      .mockResolvedValueOnce(success())
      .mockReturnValueOnce(focus.promise)
      .mockResolvedValue(success(session('actor-a', businessB)));
    vi.spyOn(authService, 'signOut').mockResolvedValue();
    setup();
    await screen.findByRole('textbox');
    fireEvent(window, new Event('focus'));
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', {
          name:
            action === 'logout'
              ? 'Log out'
              : action === 'login'
                ? 'New verified login'
                : 'Switch workspace',
        }),
      );
    });
    if (action !== 'logout')
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: 'new scope draft' },
      });
    await act(async () => {
      focus.resolve(success());
      await focus.promise;
    });
    if (action === 'logout') {
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      fireEvent(window, new Event('focus'));
      expect(read).toHaveBeenCalledTimes(2);
    } else expect(screen.getByRole('textbox')).toHaveValue('new scope draft');
  },
);
it('coalesces completed focus bursts and retains the mounted Fleet draft through a 429 verification pause', async () => {
  const read = vi
    .spyOn(authService, 'resolveSession')
    .mockResolvedValue(success());
  const { client } = setup();
  const input = await screen.findByRole('textbox');
  fireEvent.change(input, { target: { value: 'Draft before throttle' } });
  vi.useFakeTimers();
  read.mockResolvedValueOnce({
    success: false,
    data: null,
    error: 'limited',
    retryable: true,
    status: 429,
    retryAfterSeconds: 10,
    timestamp: '',
  });
  await act(async () => {
    fireEvent(window, new Event('focus'));
  });
  expect(input).not.toBeVisible();
  expect(input).toHaveValue('Draft before throttle');
  expect(
    screen.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeDisabled();
  client.setQueryData(['retained'], 'draft only');
  for (let i = 0; i < 3; i++)
    await act(async () => {
      fireEvent(window, new Event('focus'));
      fireEvent(document, new Event('visibilitychange'));
    });
  expect(read).toHaveBeenCalledTimes(2);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10000);
  });
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry Fleet identity' }),
    );
  });
  expect(screen.getByRole('textbox')).toBe(input);
  expect(input).toHaveValue('Draft before throttle');
  expect(client.getQueryData(['retained'])).toBe('draft only');
  vi.useRealTimers();
});
it('does not mount private Fleet children when its first authoritative check is throttled', async () => {
  vi.spyOn(authService, 'resolveSession').mockResolvedValue({
    success: false,
    data: null,
    error: 'limited',
    status: 429,
    retryAfterSeconds: 5,
    retryable: true,
    timestamp: '',
  });
  setup();
  await screen.findByRole('alert');
  expect(
    screen.queryByRole('textbox', { hidden: true }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeDisabled();
});
it('preserves the mounted pending OTP form through unauthenticated focus checks', async () => {
  vi.spyOn(authService, 'resolveSession').mockResolvedValue({
    success: false,
    data: null,
    timestamp: '',
  });
  function PendingOtp() {
    const auth = useAuth();
    return auth.isInitializing ? <span>Cold loading</span> : <Draft />;
  }
  render(
    <AuthProvider>
      <PendingOtp />
    </AuthProvider>,
  );
  const input = await screen.findByRole('textbox');
  fireEvent.change(input, { target: { value: 'pending email/code' } });
  await act(async () => {
    fireEvent(window, new Event('focus'));
  });
  expect(screen.getByRole('textbox')).toBe(input);
  expect(input).toHaveValue('pending email/code');
});

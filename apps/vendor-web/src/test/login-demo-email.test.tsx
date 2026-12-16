import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import LoginPage from '@/app/login/page';
const state = vi.hoisted(() => ({
  sendOtp: vi.fn(),
  clearToken: vi.fn(),
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: state.replace }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'unauthenticated',
    user: null,
    intendedDestination: '/dashboard',
    sendOtp: state.sendOtp,
    verifyOtp: vi.fn(),
    setShowPermissionPrimer: vi.fn(),
  }),
}));
vi.mock('@/lib/api-client', () => ({ clearAuthToken: state.clearToken }));
vi.mock('@/components/shared/permission-primer-dialog', () => ({
  PermissionPrimerDialog: () => null,
}));
vi.mock('@/i18n/workflow-messages', () => ({
  useWorkflowMessages: () => (key: string) => key,
  useWorkflowError: () => (error: unknown) => String(error),
}));
vi.mock('@vt/i18n/react', () => ({
  useVtMessages: () => ({ t: (key: string) => key }),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it.each(['buyer-a', 'buyer-b', 'seller-a', 'seller-b'])(
  'signs %s in from the existing email form without opening OTP',
  async (key) => {
    const replace = vi.fn();
    const realWindow = window;
    vi.stubGlobal(
      'window',
      new Proxy(realWindow, {
        get(target, key) {
          return key === 'location'
            ? { replace }
            : Reflect.get(target, key, target);
        },
      }),
    );
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ user: { id: 'judge-demo:owned' }, synthetic: true }),
        ),
      );
    vi.stubGlobal('fetch', fetcher);
    render(<LoginPage />);
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: `${key}@judge.prayaan.invalid` },
    });
    const button = screen.getByRole('button', { name: 'common.continue' });
    fireEvent.submit(button.closest('form')!);
    fireEvent.submit(button.closest('form')!);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    expect(state.clearToken).toHaveBeenCalledOnce();
    expect(state.sendOtp).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledOnce();
  },
);
it('keeps ordinary email on its existing OTP flow', async () => {
  state.sendOtp.mockResolvedValue({
    maskedContact: 'ordinary@example.com',
    retryAfterSeconds: 30,
  });
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  render(<LoginPage />);
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'ordinary@example.com' },
  });
  fireEvent.submit(screen.getByRole('textbox').closest('form')!);
  await waitFor(() =>
    expect(state.sendOtp).toHaveBeenCalledWith('ordinary@example.com'),
  );
  expect(fetcher).not.toHaveBeenCalled();
});
it('does not request OTP or navigate when demo provisioning is unavailable', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('{}', { status: 503 })),
  );
  render(<LoginPage />);
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'buyer-a@judge.prayaan.invalid' },
  });
  fireEvent.submit(screen.getByRole('textbox').closest('form')!);
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'common.continue' }),
    ).not.toBeDisabled(),
  );
  expect(state.clearToken).not.toHaveBeenCalled();
  expect(state.sendOtp).not.toHaveBeenCalled();
});

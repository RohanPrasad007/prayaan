import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderFleetLanguage as render } from './render-fleet-language';
import { MemoryRouter } from 'react-router';
import { LoginPage } from '@/app/(auth)/login/view';
import { authService } from '@/services';

const mockNavigate = vi.fn();
vi.mock('react-router', async () => {
  const actual = await vi.importActual('react-router');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('LoginPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders with an empty input and shows the email placeholder', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const input = screen.getByPlaceholderText(
      'name@example.com',
    ) as HTMLInputElement;
    expect(input).toBeInTheDocument();
    expect(input.value).toBe('');
    expect(
      screen.getByRole('button', { name: /send code/i }),
    ).toBeInTheDocument();
  });

  it('does not show an expired notice from stale navigation state', () => {
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/login', state: { sessionExpired: true } },
        ]}
      >
        <LoginPage />
      </MemoryRouter>,
    );

    expect(
      screen.queryByText(/your session has expired/i),
    ).not.toBeInTheDocument();
  });

  it('shows error when submitting empty email address', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const button = screen.getByRole('button', { name: /send code/i });
    fireEvent.submit(button.closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /email address is required/i,
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('shows error when email format is invalid', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const input = screen.getByPlaceholderText('name@example.com');
    fireEvent.change(input, { target: { value: 'invalid-email' } });

    const button = screen.getByRole('button', { name: /send code/i });
    fireEvent.submit(button.closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /please enter a valid email address/i,
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('navigates to OTP verification when valid email is provided and send succeeds', async () => {
    vi.spyOn(authService, 'sendVerificationCode').mockResolvedValueOnce({
      success: true,
      data: { email: 'owner@vt.in' },
      timestamp: new Date().toISOString(),
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const input = screen.getByPlaceholderText('name@example.com');
    fireEvent.change(input, { target: { value: 'owner@vt.in' } });

    const button = screen.getByRole('button', { name: /send code/i });
    fireEvent.submit(button.closest('form')!);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/verify-otp', {
        state: { email: 'owner@vt.in' },
      });
    });
  });

  it('trims the email before dispatching and prevents duplicate submits', async () => {
    let resolveRequest!: (
      value: Awaited<ReturnType<typeof authService.sendVerificationCode>>,
    ) => void;
    const request = new Promise<
      Awaited<ReturnType<typeof authService.sendVerificationCode>>
    >((resolve) => {
      resolveRequest = resolve;
    });
    const send = vi
      .spyOn(authService, 'sendVerificationCode')
      .mockReturnValue(request);
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: '  owner@vt.in  ' },
    });
    const form = screen
      .getByRole('button', { name: /send code/i })
      .closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith('owner@vt.in');
    expect(
      screen.getByRole('button', { name: /sending code/i }),
    ).toBeDisabled();
    resolveRequest({
      success: true,
      data: { email: 'owner@vt.in' },
      timestamp: new Date().toISOString(),
    });
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('/verify-otp', {
        state: { email: 'owner@vt.in' },
      }),
    );
  });

  it('displays API error alert when code dispatch fails', async () => {
    vi.spyOn(authService, 'sendVerificationCode').mockResolvedValueOnce({
      success: false,
      error: 'Rate limit exceeded. Please wait a few moments.',
      code: 'RATE_LIMIT_EXCEEDED',
      timestamp: new Date().toISOString(),
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const input = screen.getByPlaceholderText('name@example.com');
    fireEvent.change(input, { target: { value: 'owner@vt.in' } });

    const button = screen.getByRole('button', { name: /send code/i });
    fireEvent.submit(button.closest('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/too many requests/i);
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('demo email on the normal Fleet login form', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('signs in fleet@judge.prayaan.invalid without requesting an OTP', async () => {
    const replace = vi.fn();
    const actualWindow = window;
    vi.stubGlobal(
      'window',
      new Proxy(actualWindow, {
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
    const send = vi.spyOn(authService, 'sendVerificationCode');
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'fleet@judge.prayaan.invalid' },
    });
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.submit(button.closest('form')!);
    fireEvent.submit(button.closest('form')!);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    expect(send).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledOnce();
  });
});

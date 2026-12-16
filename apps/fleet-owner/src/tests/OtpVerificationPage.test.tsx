import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, act } from '@testing-library/react';
import { renderFleetLanguage as render } from './render-fleet-language';
import { MemoryRouter } from 'react-router';
import { OtpVerificationPage } from '@/app/(auth)/verify-otp/view';
import { localStore } from '@/data';
import { authService } from '@/services';

const mockNavigate = vi.fn();
vi.mock('react-router', async () => {
  const actual = await vi.importActual('react-router');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('OtpVerificationPage Component', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    if (
      typeof localStorage !== 'undefined' &&
      typeof localStorage.clear === 'function'
    ) {
      localStorage.clear();
    }
    localStore.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('retains the pending email when background storage disappears and still submits the code', async () => {
    const saved = vi
      .spyOn(authService, 'getSavedEmail')
      .mockReturnValue('owner@example.test');
    const verify = vi.spyOn(authService, 'verifyOtp').mockResolvedValue({
      success: false,
      error: 'Controlled invalid code',
      timestamp: new Date().toISOString(),
    });
    render(
      <MemoryRouter initialEntries={['/verify-otp']}>
        <OtpVerificationPage />
      </MemoryRouter>,
    );
    saved.mockReturnValue(null);
    act(() => {
      fireEvent(window, new Event('focus'));
      vi.advanceTimersByTime(1000);
    });
    screen.getAllByRole('textbox').forEach((input, index) => {
      fireEvent.change(input, { target: { value: String(index + 1) } });
    });
    await act(async () => {
      fireEvent.submit(
        screen
          .getByRole('button', { name: /verify & confirm/i })
          .closest('form')!,
      );
    });
    expect(verify).toHaveBeenCalledWith('123456', 'owner@example.test');
    expect(
      screen.queryByText(/Email address is missing/),
    ).not.toBeInTheDocument();
  });

  it('sends only one verification request for rapid duplicate submits', async () => {
    let resolveRequest!: (
      value: Awaited<ReturnType<typeof authService.verifyOtp>>,
    ) => void;
    const request = new Promise<
      Awaited<ReturnType<typeof authService.verifyOtp>>
    >((resolve) => {
      resolveRequest = resolve;
    });
    const verify = vi.spyOn(authService, 'verifyOtp').mockReturnValue(request);
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );
    screen.getAllByRole('textbox').forEach((input, index) => {
      fireEvent.change(input, { target: { value: String(index + 1) } });
    });
    const form = screen
      .getByRole('button', { name: /verify & confirm/i })
      .closest('form')!;
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(verify).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveRequest({
        success: false,
        error: 'Invalid code',
        timestamp: new Date().toISOString(),
      });
      await request;
    });
  });

  it('sends only one resend request for rapid duplicate clicks', async () => {
    let resolveRequest!: (
      value: Awaited<ReturnType<typeof authService.sendVerificationCode>>,
    ) => void;
    const request = new Promise<
      Awaited<ReturnType<typeof authService.sendVerificationCode>>
    >((resolve) => {
      resolveRequest = resolve;
    });
    const resend = vi
      .spyOn(authService, 'sendVerificationCode')
      .mockReturnValue(request);
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    const button = screen.getByRole('button', { name: /resend code/i });
    act(() => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    expect(resend).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveRequest({
        success: false,
        error: 'Please try again',
        timestamp: new Date().toISOString(),
      });
      await request;
    });
  });

  it('renders with 6 empty inputs with no pre-filled values', () => {
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(6);

    inputs.forEach((input) => {
      expect((input as HTMLInputElement).value).toBe('');
    });
  });

  it('renders active input in dashed rust border and filled inputs in solid rust border', () => {
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    const inputs = screen.getAllByRole('textbox');

    // First input starts active with dashed rust class
    expect(inputs[0].className).toContain('border-dashed');
    expect(inputs[0].className).toContain('border-rust');

    // Inactive unfilled input starts with line border class
    expect(inputs[1].className).toContain('border-line');

    // Fill first digit
    fireEvent.change(inputs[0], { target: { value: '4' } });

    // First input becomes filled with solid rust border
    expect(inputs[0].className).toContain('border-solid');
    expect(inputs[0].className).toContain('border-rust');

    // Second input becomes active with dashed rust border
    expect(inputs[1].className).toContain('border-dashed');
    expect(inputs[1].className).toContain('border-rust');
  });

  it('renders initial 1-minute countdown timer (01:00)', () => {
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/01:00/i)).toBeInTheDocument();

    // Advance timer by 5 seconds
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.getByText(/00:55/i)).toBeInTheDocument();
  });

  it('shows resend code button when timer expires and allows resetting', async () => {
    vi.spyOn(authService, 'sendVerificationCode').mockResolvedValue({
      success: true,
      data: { email: 'owner@vt.in' },
      timestamp: new Date().toISOString(),
    });
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    // Advance timer by 60 seconds
    act(() => {
      vi.advanceTimersByTime(60000);
    });

    const resendBtn = screen.getByRole('button', { name: /resend code/i });
    expect(resendBtn).toBeInTheDocument();

    // Click resend
    await act(async () => {
      fireEvent.click(resendBtn);
      await vi.advanceTimersByTimeAsync(50);
    });

    // Timer restarts at 01:00
    expect(screen.getByText(/01:00/i)).toBeInTheDocument();
  });

  it('validates empty/incomplete OTP on submit and displays error', async () => {
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    const submitBtn = screen.getByRole('button', { name: /verify & confirm/i });
    await act(async () => {
      fireEvent.click(submitBtn);
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      /enter the complete 6-digit verification code/i,
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('clears error alert when user changes input', async () => {
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    const submitBtn = screen.getByRole('button', { name: /verify & confirm/i });
    await act(async () => {
      fireEvent.click(submitBtn);
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    const inputs = screen.getAllByRole('textbox');
    fireEvent.change(inputs[0], { target: { value: '1' } });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('accepts valid 6-digit OTP, displays verification popup, and allows navigating to dashboard', async () => {
    vi.spyOn(authService, 'verifyOtp').mockResolvedValue({
      success: true,
      data: {
        phone: '+919823044812',
        email: 'owner@vt.in',
        userId: 'user-001',
        token: 'token-test',
        active: true,
        signedInAt: new Date().toISOString(),
        user: {
          userId: 'user-001',
          email: 'owner@vt.in',
          businesses: [
            {
              id: '550e8400-e29b-41d4-a716-446655440000',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        } as any,
      },
      timestamp: new Date().toISOString(),
    });
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    const inputs = screen.getAllByRole('textbox');
    const userEnteredOtp = ['7', '8', '9', '0', '1', '2'];

    inputs.forEach((input, index) => {
      fireEvent.change(input, { target: { value: userEnteredOtp[index] } });
    });

    const submitBtn = screen.getByRole('button', { name: /verify & confirm/i });
    await act(async () => {
      fireEvent.click(submitBtn);
      await vi.advanceTimersByTimeAsync(50);
    });

    // Error alert is not present
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Modal popup dialog is shown
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(/otp verified/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /go to dashboard/i }),
    ).toBeInTheDocument();

    // Click on Go to Dashboard
    const goToDashboardBtn = screen.getByRole('button', {
      name: /go to dashboard/i,
    });
    fireEvent.click(goToDashboardBtn);

    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('automatically navigates to dashboard after popup appears', async () => {
    vi.spyOn(authService, 'verifyOtp').mockResolvedValue({
      success: true,
      data: {
        phone: '+919823044812',
        email: 'owner@vt.in',
        userId: 'user-001',
        token: 'token-test',
        active: true,
        signedInAt: new Date().toISOString(),
        user: {
          userId: 'user-001',
          email: 'owner@vt.in',
          businesses: [
            {
              id: '550e8400-e29b-41d4-a716-446655440000',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        } as any,
      },
      timestamp: new Date().toISOString(),
    });
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    const inputs = screen.getAllByRole('textbox');
    ['1', '2', '3', '4', '5', '6'].forEach((val, index) => {
      fireEvent.change(inputs[index], { target: { value: val } });
    });

    const submitBtn = screen.getByRole('button', { name: /verify & confirm/i });
    await act(async () => {
      fireEvent.click(submitBtn);
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();

    // Advance timers by 1800ms
    act(() => {
      vi.advanceTimersByTime(1800);
    });

    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('allows user to change email address via back action link to login', () => {
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    const backLink = screen.getByRole('link', { name: /change email/i });
    expect(backLink).toBeInTheDocument();
    expect(backLink).toHaveAttribute('href', '/login');
  });

  it('does not claim real SMS delivery anywhere on the screen', () => {
    const { container } = render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/verify-otp', state: { email: 'owner@vt.in' } },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>,
    );

    // Verify no claim of SMS or carrier delivery is present
    expect(container.textContent).not.toMatch(/sms/i);
    expect(container.textContent).not.toMatch(/text message/i);
    expect(
      screen.getByText(/enter the 6-digit verification code sent to/i),
    ).toBeInTheDocument();
  });
});

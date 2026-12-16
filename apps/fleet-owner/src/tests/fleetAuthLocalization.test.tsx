import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderFleetLanguage as render } from './render-fleet-language';
import { OtpVerificationPage } from '@/app/(auth)/verify-otp/view';
import { FleetAuthLanguage } from '@/components/auth/FleetAuthLanguage';
import AuthLayout from '@/app/(auth)/layout';
import { authService } from '@/services';
import { readyFleetFixture } from './fixtures/fleet-identity';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  resolve: vi.fn(),
  setSession: vi.fn(),
  signOut: vi.fn(),
  initializing: false,
  signingOut: false,
  throttled: false,
  retryAt: 0,
}));
vi.mock('react-router', async () => ({
  ...(await vi.importActual('react-router')),
  useNavigate: () => mocks.navigate,
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    isInitializing: mocks.initializing,
    isSigningOut: mocks.signingOut,
    isSessionThrottled: mocks.throttled,
    sessionRetryAt: mocks.retryAt,
    resolveSession: mocks.resolve,
    setSession: mocks.setSession,
    signOut: mocks.signOut,
    signOutError: null,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mocks.initializing = false;
  mocks.signingOut = false;
  mocks.throttled = false;
  mocks.retryAt = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
function otp() {
  return (
    <FleetAuthLanguage>
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/verify-otp',
            search: '?redirect=%2Frequests%3Ftab%3Dpending',
            state: { email: 'Original_Owner@example.test' },
          },
        ]}
      >
        <OtpVerificationPage />
      </MemoryRouter>
    </FleetAuthLanguage>
  );
}
const choose = (value: string) =>
  fireEvent.change(screen.getByTestId('vt-language-selector'), {
    target: { value },
  });

describe('Fleet auth presentation never restarts protocol work', () => {
  it('preserves resend cooldown, translates its completed notice and sends once only after explicit action', async () => {
    const send = vi
      .spyOn(authService, 'sendVerificationCode')
      .mockResolvedValue({ success: true, timestamp: 'controlled' });
    render(otp());
    fireEvent.change(screen.getAllByRole('textbox')[0], {
      target: { value: '7' },
    });
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByText('00:30')).toBeInTheDocument();
    choose('hi');
    expect(
      screen.getByRole('button', { name: 'कोड दोबारा भेजें' }),
    ).toBeDisabled();
    expect(screen.getAllByRole('textbox')[0]).toHaveValue('7');
    expect(send).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'कोड दोबारा भेजें' }));
    });
    expect(send).toHaveBeenCalledExactlyOnceWith('Original_Owner@example.test');
    expect(screen.getByText('01:00')).toBeInTheDocument();
    for (const input of screen.getAllByRole('textbox'))
      expect(input).toHaveValue('');
    choose('kn');
    expect(
      screen.getByText(
        'Original_Owner@example.test ಗೆ ಹೊಸ ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ.',
      ),
    ).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'ಕೋಡ್ ಮತ್ತೆ ಕಳುಹಿಸಿ' }),
    ).toBeDisabled();
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('00:59')).toBeInTheDocument();
  });

  it('keeps an in-flight verification and original success navigation deadline/destination across locale changes', async () => {
    let finish!: (
      value: Awaited<ReturnType<typeof authService.verifyOtp>>,
    ) => void;
    const verify = vi.spyOn(authService, 'verifyOtp').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(otp());
    screen
      .getAllByRole('textbox')
      .forEach((input, index) =>
        fireEvent.change(input, { target: { value: String(index + 1) } }),
      );
    await act(async () => {
      fireEvent.submit(
        screen
          .getByRole('button', { name: 'Verify & Confirm →' })
          .closest('form')!,
      );
    });
    choose('hi');
    expect(
      screen.getByRole('button', { name: 'सत्यापन हो रहा है…' }),
    ).toBeDisabled();
    expect(verify).toHaveBeenCalledExactlyOnceWith(
      '123456',
      'Original_Owner@example.test',
    );
    await act(async () => {
      finish({
        success: true,
        timestamp: 'controlled',
        data: {
          userId: 'user-001',
          phone: '',
          email: 'Original_Owner@example.test',
          token: 'session-cookie',
          active: true,
          signedInAt: 'controlled',
          fleetContext: readyFleetFixture(),
        },
      });
    });
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Original_Owner@example.test',
    );
    expect(mocks.setSession).toHaveBeenCalledTimes(1);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    choose('kn');
    expect(screen.getByRole('dialog')).toHaveTextContent('ಒಟಿಪಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ');
    await act(async () => {
      vi.advanceTimersByTime(799);
    });
    expect(mocks.navigate).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(
      '/requests?tab=pending',
    );
    expect(verify).toHaveBeenCalledTimes(1);
  });

  it('exposes public locale choice during initialization and keeps throttled identity retry explicit', async () => {
    mocks.initializing = true;
    const view = render(
      <AuthLayout>
        <p>Controlled child</p>
      </AuthLayout>,
    );
    choose('hi');
    expect(screen.getByRole('status')).toHaveTextContent('फ़्लीट सत्र की जाँच');
    expect(screen.queryByText('Controlled child')).not.toBeInTheDocument();
    expect(mocks.resolve).not.toHaveBeenCalled();
    mocks.initializing = false;
    mocks.throttled = true;
    mocks.retryAt = Date.now() + 30_000;
    view.rerender(
      <AuthLayout>
        <p>Controlled child</p>
      </AuthLayout>,
    );
    expect(
      screen.getByRole('button', { name: 'फ़्लीट पहचान दोबारा जाँचें' }),
    ).toBeDisabled();
    choose('kn');
    expect(
      screen.getByRole('button', { name: 'ಫ್ಲೀಟ್ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ' }),
    ).toBeDisabled();
    expect(mocks.resolve).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    choose('en');
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry Fleet identity' }),
    );
    expect(mocks.resolve).toHaveBeenCalledTimes(1);
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});

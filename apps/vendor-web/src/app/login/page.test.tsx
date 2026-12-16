import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './page';

const mocks = vi.hoisted(() => ({
  sendOtp: vi.fn(),
  verifyOtp: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    sendOtp: mocks.sendOtp,
    verifyOtp: mocks.verifyOtp,
    status: 'unauthenticated',
    user: null,
    intendedDestination: '/dashboard',
    showPermissionPrimer: false,
    setShowPermissionPrimer: vi.fn(),
  }),
}));

vi.mock('@/components/shared/permission-primer-dialog', () => ({
  PermissionPrimerDialog: () => null,
}));

describe('vendor sign-in form', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('labels both fields and routes a verified business to the dashboard', async () => {
    mocks.sendOtp.mockResolvedValue({
      success: true,
      maskedContact: 'l***@example.com',
    });
    mocks.verifyOtp.mockResolvedValue({
      vendor: { business: { id: 'business-1' } },
      me: { vendorContext: { state: 'READY' } },
    });
    render(<LoginPage />);

    fireEvent.change(screen.getByRole('textbox', { name: /email address/i }), {
      target: { value: 'lakshay@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText('l***@example.com')).toBeInTheDocument();
    expect(mocks.sendOtp).toHaveBeenCalledWith('lakshay@example.com');

    fireEvent.change(
      screen.getByRole('textbox', { name: /6-digit verification code/i }),
      {
        target: { value: '123456' },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Verify & continue' }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/dashboard'));
    expect(mocks.verifyOtp).toHaveBeenCalledWith(
      'lakshay@example.com',
      '123456',
    );
  });

  it('rejects an incomplete OTP before contacting the auth service', async () => {
    mocks.sendOtp.mockResolvedValue({
      success: true,
      maskedContact: 'l***@example.com',
    });
    render(<LoginPage />);
    fireEvent.change(screen.getByRole('textbox', { name: /email address/i }), {
      target: { value: 'lakshay@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    await screen.findByText('l***@example.com');

    fireEvent.change(
      screen.getByRole('textbox', { name: /6-digit verification code/i }),
      {
        target: { value: '123' },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Verify & continue' }));
    expect(
      await screen.findByText(
        'Please enter the complete 6-digit verification code.',
      ),
    ).toBeInTheDocument();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });
  it('locks concurrent actions and uses the server resend cooldown', async () => {
    let resolve!: (value: unknown) => void;
    mocks.sendOtp.mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    render(<LoginPage />);
    const email = screen.getByRole('textbox', { name: /email address/i });
    fireEvent.change(email, { target: { value: 'owner@example.com' } });
    const form = screen
      .getByRole('button', { name: 'Send code' })
      .closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(mocks.sendOtp).toHaveBeenCalledTimes(1);
    expect(email).toBeDisabled();
    resolve({
      success: true,
      maskedContact: 'ow***@example.com',
      retryAfterSeconds: 90,
    });
    await screen.findByText('Resend in 90 seconds');
    const code = screen.getByRole('textbox', {
      name: /6-digit verification code/i,
    });
    expect(code).toHaveAttribute('inputmode', 'numeric');
    expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    fireEvent.change(code, { target: { value: '123456' } });
    mocks.verifyOtp.mockRejectedValueOnce(
      Error('Code expired. Request a new code.'),
    );
    fireEvent.submit(code.closest('form')!);
    expect(
      await screen.findByText('Code expired. Request a new code.'),
    ).toBeInTheDocument();
    expect(code).toHaveValue('123456');
    fireEvent.click(screen.getByRole('button', { name: 'Change email' }));
    expect(screen.getByRole('textbox', { name: /email address/i })).toHaveValue(
      'owner@example.com',
    );
    expect(screen.getByRole('button', { name: /Try again in/ })).toBeDisabled();
  });

  it('holds verification after a server 429 without discarding the code', async () => {
    mocks.sendOtp.mockResolvedValue({
      success: true,
      maskedContact: 'ow***@example.com',
    });
    mocks.verifyOtp.mockRejectedValueOnce(
      Object.assign(Error('rate limited'), {
        status: 429,
        retryAfterSeconds: 75,
      }),
    );
    render(<LoginPage />);
    fireEvent.change(screen.getByRole('textbox', { name: /email address/i }), {
      target: { value: 'owner@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    const code = await screen.findByRole('textbox', {
      name: /6-digit verification code/i,
    });
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.submit(code.closest('form')!);
    expect(
      await screen.findByRole('button', { name: 'Try again in 75s' }),
    ).toBeDisabled();
    fireEvent.submit(code.closest('form')!);
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(1);
    expect(code).toHaveValue('123456');
  });
  it('rejects invalid email with focus and never sends a request', async () => {
    render(<LoginPage />);
    const email = screen.getByRole('textbox', { name: /email address/i });
    fireEvent.change(email, { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(
      await screen.findByText('Enter a valid email address.'),
    ).toBeInTheDocument();
    expect(email).toHaveFocus();
    expect(mocks.sendOtp).not.toHaveBeenCalled();
  });
});

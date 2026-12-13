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

    fireEvent.change(
      screen.getByRole('textbox', { name: /registered email address/i }),
      {
        target: { value: 'lakshay@example.com' },
      },
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Send Verification Code' }),
    );
    expect(await screen.findByText('l***@example.com')).toBeInTheDocument();
    expect(mocks.sendOtp).toHaveBeenCalledWith('lakshay@example.com');

    fireEvent.change(
      screen.getByRole('textbox', { name: /6-digit verification code/i }),
      {
        target: { value: '123456' },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Continue' }));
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
    fireEvent.change(
      screen.getByRole('textbox', { name: /registered email address/i }),
      {
        target: { value: 'lakshay@example.com' },
      },
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Send Verification Code' }),
    );
    await screen.findByText('l***@example.com');

    fireEvent.change(
      screen.getByRole('textbox', { name: /6-digit verification code/i }),
      {
        target: { value: '123' },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Continue' }));
    expect(
      await screen.findByText(
        'Please enter the complete 6-digit verification code.',
      ),
    ).toBeInTheDocument();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });
});

import { afterEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import OnboardingPage from './page';

const mocks = vi.hoisted(() => ({
  completeOnboarding: vi.fn(async () => {}),
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: { email: 'trader@example.com', phone: '', business: undefined },
    status: 'authenticated',
    completeOnboarding: mocks.completeOnboarding,
  }),
}));
vi.mock('@/env/client', () => ({
  vendorPublicEnv: {
    NEXT_PUBLIC_APP_NAME: 'VT',
    NEXT_PUBLIC_BRAND_SHORT_NAME: 'VT',
    NEXT_PUBLIC_SUPPORT_EMAIL: 'support@example.com',
  },
}));

afterEach(() => {
  cleanup();
  mocks.completeOnboarding.mockClear();
  mocks.replace.mockClear();
});

it('submits the connected fields without requiring unsupported mock-only details', async () => {
  render(<OnboardingPage />);

  expect(screen.queryByPlaceholderText('9876543210')).not.toBeInTheDocument();
  expect(screen.queryByPlaceholderText('e.g. Jaipur')).not.toBeInTheDocument();
  expect(
    screen.queryByPlaceholderText('e.g. 08AAAAA0000A1Z5'),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('e.g. Shivendra Singh'), {
    target: { value: 'Asha Patel' },
  });
  fireEvent.change(
    screen.getByPlaceholderText('e.g. Kushwah Agri Traders & Mandi Suppliers'),
    {
      target: { value: 'Asha Traders' },
    },
  );
  fireEvent.change(
    screen.getByLabelText('Operational pickup / delivery phone (required)'),
    { target: { value: '9876543210' } },
  );
  fireEvent.click(screen.getByRole('button', { name: /Complete Setup/ }));

  await waitFor(() =>
    expect(mocks.completeOnboarding).toHaveBeenCalledWith({
      contactPerson: 'Asha Patel',
      businessName: 'Asha Traders',
      phone: '+919876543210',
      city: '',
      state: '',
      gstin: undefined,
    }),
  );
});

it('collects an alternate operational phone without replacing the login identity and preserves malformed input', async () => {
  render(<OnboardingPage />);
  fireEvent.change(screen.getByPlaceholderText('e.g. Shivendra Singh'), {
    target: { value: 'Asha Patel' },
  });
  fireEvent.change(
    screen.getByPlaceholderText('e.g. Kushwah Agri Traders & Mandi Suppliers'),
    { target: { value: 'Asha Traders' } },
  );
  const phone = screen.getByLabelText(
    'Operational pickup / delivery phone (required)',
  );
  fireEvent.change(phone, { target: { value: 'bad-phone' } });
  fireEvent.click(screen.getByRole('button', { name: /Complete Setup/ }));
  expect(
    await screen.findByText(/Enter a valid 10-digit Indian mobile/),
  ).toBeInTheDocument();
  expect(phone).toHaveValue('bad-phone');
  expect(mocks.completeOnboarding).not.toHaveBeenCalled();
  fireEvent.change(phone, { target: { value: '+91 98765 43210' } });
  fireEvent.click(screen.getByRole('button', { name: /Complete Setup/ }));
  await waitFor(() =>
    expect(mocks.completeOnboarding).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+919876543210',
        contactPerson: 'Asha Patel',
      }),
    ),
  );
});

it('requires an Indian mobile, retains the draft and coalesces rapid setup submissions', async () => {
  render(<OnboardingPage />);
  fireEvent.change(screen.getByPlaceholderText('e.g. Shivendra Singh'), {
    target: { value: 'Asha Patel' },
  });
  fireEvent.change(
    screen.getByPlaceholderText('e.g. Kushwah Agri Traders & Mandi Suppliers'),
    { target: { value: 'Asha Traders' } },
  );
  const button = screen.getByRole('button', { name: /Complete Setup/ });
  const form = button.closest('form')!;
  const phone = screen.getByLabelText(
    'Operational pickup / delivery phone (required)',
  );
  expect(phone).toBeRequired();
  for (const value of ['', '+44 20 7946 0958', '1234567890']) {
    fireEvent.change(phone, { target: { value } });
    fireEvent.submit(form);
    expect(
      await screen.findByText(/Enter a valid 10-digit Indian mobile/),
    ).toBeInTheDocument();
    expect(phone).toHaveValue(value);
  }
  expect(mocks.completeOnboarding).not.toHaveBeenCalled();
  let reject!: (reason: Error) => void;
  mocks.completeOnboarding.mockImplementationOnce(
    () =>
      new Promise<void>((_, fail) => {
        reject = fail;
      }),
  );
  fireEvent.change(phone, { target: { value: '98765 43210' } });
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(mocks.completeOnboarding).toHaveBeenCalledTimes(1);
  reject(Error('Delivery default readback unavailable'));
  expect(
    await screen.findByText('Delivery default readback unavailable'),
  ).toBeInTheDocument();
  expect(phone).toHaveValue('98765 43210');
  expect(screen.getByPlaceholderText('e.g. Shivendra Singh')).toHaveValue(
    'Asha Patel',
  );
  fireEvent.submit(form);
  await waitFor(() =>
    expect(mocks.completeOnboarding).toHaveBeenCalledTimes(2),
  );
});

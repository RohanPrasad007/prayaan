import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import HomePage from './page';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  status: 'unauthenticated',
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: mocks.status,
    user: mocks.status === 'authenticated' ? { id: 'user-1' } : null,
  }),
}));

beforeEach(() => {
  mocks.push.mockReset();
  mocks.status = 'unauthenticated';
});

it('sends public searches to sign-in before the connected catalogue', () => {
  render(<HomePage />);
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Search available listings' }),
    {
      target: { value: 'steel' },
    },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  expect(mocks.push).toHaveBeenCalledWith(
    '/login?redirect=%2Fcatalogue%3Fsearch%3Dsteel',
  );
  expect(
    screen.queryByText('Tata Tiscon Authorized Cluster'),
  ).not.toBeInTheDocument();
});

it('opens the connected catalogue for signed-in users', () => {
  mocks.status = 'authenticated';
  render(<HomePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Browse catalogue' }));
  expect(mocks.push).toHaveBeenCalledWith('/catalogue');
});

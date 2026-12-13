import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
vi.mock('@/api/client/httpClient', () => ({
  httpClient: { get: vi.fn(async () => null) },
}));
import QuotesPage from './page';
it('directs Fleet to accept platform-priced jobs without a price or bid form', () => {
  render(<QuotesPage />);
  expect(
    screen.getByRole('heading', { name: 'VT freight prices' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'View jobs and calculated prices' }),
  ).toHaveAttribute('href', '/transport-requests');
  expect(
    screen.queryByRole('button', { name: 'Submit carrier quote' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Price in rupees')).not.toBeInTheDocument();
});

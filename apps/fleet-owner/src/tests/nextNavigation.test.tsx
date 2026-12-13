import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { Link, NavLink, useNavigate } from '../lib/navigation';

const push = vi.fn();
const replace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => '/vehicles',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

vi.mock('next/link', () => ({
  default: ({ href, ...props }: ComponentProps<'a'>) => <a href={href} {...props} />,
}));

function NavigationButtons() {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate('javascript:alert(1)')}>Unsafe</button>
      <button onClick={() => navigate('/vehicles/123?tab=documents')}>Safe</button>
    </>
  );
}

describe('Next client navigation', () => {
  beforeEach(() => {
    push.mockClear();
    replace.mockClear();
  });

  it('blocks unsafe router destinations and keeps valid deep links', () => {
    render(<NavigationButtons />);
    fireEvent.click(screen.getByRole('button', { name: 'Unsafe' }));
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Safe' }));
    expect(push).toHaveBeenCalledWith('/vehicles/123?tab=documents');
  });

  it('renders internal links and marks the active route', () => {
    render(
      <>
        <Link to="https://example.com">External</Link>
        <NavLink to="/vehicles">Vehicles</NavLink>
      </>
    );
    expect(screen.queryByText('External')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vehicles' })).toHaveAttribute('aria-current', 'page');
  });
});

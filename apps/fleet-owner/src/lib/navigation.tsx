'use client';

import { useCallback, useEffect } from 'react';
import NextLink from 'next/link';
import { getInternalPath } from './internalPath';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams,
} from 'next/navigation';

type LinkProps = Omit<React.ComponentProps<typeof NextLink>, 'href'> & {
  to: string;
  state?: unknown;
};

export function Link({ to, state: _state, ...props }: LinkProps) {
  const href = getInternalPath(to);
  return href ? <NextLink href={href} {...props} /> : null;
}

type NavLinkProps = Omit<LinkProps, 'className'> & {
  className?: string | ((state: { isActive: boolean }) => string);
  end?: boolean;
};

export function NavLink({ to, className, end, ...props }: NavLinkProps) {
  const pathname = usePathname();
  const isActive = end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
  const resolvedClassName = typeof className === 'function' ? className({ isActive }) : className;
  return <Link to={to} className={resolvedClassName} aria-current={isActive ? 'page' : undefined} {...props} />;
}

interface NavigateOptions {
  replace?: boolean;
  state?: unknown;
}

function saveNavigationState(path: string, state: unknown) {
  if (state === undefined || typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`fleet-navigation:${path.split('?')[0]}`, JSON.stringify(state));
  } catch {
    // Navigation still works if browser storage is unavailable.
  }
}

export function useNavigate() {
  const router = useRouter();
  return useCallback((to: string, options: NavigateOptions = {}) => {
    const href = getInternalPath(to);
    if (!href) return;
    saveNavigationState(href, options.state);
    if (options.replace) router.replace(href);
    else router.push(href);
  }, [router]);
}

export function useLocation() {
  const pathname = usePathname();
  const searchParams = useNextSearchParams();
  const search = searchParams.toString();
  let state: unknown = null;
  if (typeof window !== 'undefined') {
    try {
      const stored = window.sessionStorage.getItem(`fleet-navigation:${pathname}`);
      if (stored) state = JSON.parse(stored);
    } catch {
      // A fresh visit has no navigation state.
    }
  }
  return { pathname, search: search ? `?${search}` : '', state };
}

export function useParams<T extends Record<string, string | undefined>>() {
  return useNextParams() as T;
}

export function useSearchParams(): [URLSearchParams] {
  const params = useNextSearchParams();
  return [new URLSearchParams(params.toString())];
}

export function Navigate({ to, replace = false, state }: { to: string; replace?: boolean; state?: unknown }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace, state });
  }, [navigate, replace, state, to]);
  return null;
}

export function Outlet() {
  return null;
}

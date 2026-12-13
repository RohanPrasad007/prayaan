'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';

function IsolatedQueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  useEffect(() => () => queryClient.clear(), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

export function VendorQueryProvider({ children }: { children: ReactNode }) {
  const { status, user, verificationPaused } = useAuth();
  const identity =
    (status === 'authenticated' || verificationPaused) && user?.business?.id
      ? `${user?.id ?? 'guest'}:${user?.business?.id ?? 'unresolved'}`
      : 'guest';
  return (
    <IsolatedQueryProvider key={identity}>{children}</IsolatedQueryProvider>
  );
}

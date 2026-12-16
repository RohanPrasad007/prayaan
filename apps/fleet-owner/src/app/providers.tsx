'use client';

import { useState, useCallback } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { AuthProvider } from '@/context';
import { Toaster } from '@vt/ui/components/sonner';
import { FleetLanguageProvider } from './language-provider';

const QueryDevtools =
  process.env.NODE_ENV === 'development'
    ? dynamic(() => import('./query-devtools'), { ssr: false })
    : null;

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 2,
            retry: 1,
            refetchOnWindowFocus: true,
          },
        },
      }),
  );

  const clearPrivateQueries = useCallback(() => {
    void queryClient.cancelQueries();
    queryClient.clear();
  }, [queryClient]);
  return (
    <FleetLanguageProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider onSessionBoundary={clearPrivateQueries}>
          {children}
        </AuthProvider>
        <Toaster theme="light" position="top-right" closeButton />
        {QueryDevtools && <QueryDevtools />}
      </QueryClientProvider>
    </FleetLanguageProvider>
  );
}

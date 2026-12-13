import { useEffect } from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { VendorQueryProvider } from './query-provider';
import { vendorQueryKeys } from './keys';

const authState = vi.hoisted(() => ({
  userId: 'user-a',
  businessId: 'business-a',
  status: 'authenticated',
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: { id: authState.userId, business: { id: authState.businessId } },
    status: authState.status,
  }),
}));

function CacheProbe({ onClient }: { onClient: (client: QueryClient) => void }) {
  const client = useQueryClient();
  useEffect(() => onClient(client), [client, onClient]);
  return null;
}

describe('vendor query isolation', () => {
  it('clears cached business data when the authenticated user changes', async () => {
    authState.userId = 'user-a';
    let queryClient!: QueryClient;
    const onClient = (client: QueryClient) => {
      queryClient = client;
    };
    const view = render(
      <VendorQueryProvider>
        <CacheProbe onClient={onClient} />
      </VendorQueryProvider>,
    );
    const firstKey = vendorQueryKeys.listings('user-a', 'business-a');
    act(() => queryClient.setQueryData(firstKey, [{ id: 'private-lot' }]));
    expect(queryClient.getQueryData(firstKey)).toHaveLength(1);

    authState.userId = 'user-b';
    view.rerender(
      <VendorQueryProvider>
        <CacheProbe onClient={onClient} />
      </VendorQueryProvider>,
    );
    await waitFor(() =>
      expect(queryClient.getQueryData(firstKey)).toBeUndefined(),
    );
    view.unmount();
  });
});

it('clears the old private client when one person resolves another authorized business', async () => {
  authState.userId = 'user-a';
  authState.businessId = 'business-a';
  let client!: QueryClient;
  const onClient = (value: QueryClient) => {
    client = value;
  };
  const view = render(
    <VendorQueryProvider>
      <CacheProbe onClient={onClient} />
    </VendorQueryProvider>,
  );
  const old = client;
  act(() => old.setQueryData(['packing-library', 'business-a'], ['private']));
  authState.businessId = 'business-b';
  view.rerender(
    <VendorQueryProvider>
      <CacheProbe onClient={onClient} />
    </VendorQueryProvider>,
  );
  await waitFor(() => expect(client).not.toBe(old));
  expect(old.getQueryCache().getAll()).toHaveLength(0);
});

it('clears private records and retires a pending read when the account signs out', async () => {
  authState.userId = 'user-a';
  authState.businessId = 'business-a';
  authState.status = 'authenticated';
  let client!: QueryClient;
  const onClient = (value: QueryClient) => {
    client = value;
  };
  const view = render(
    <VendorQueryProvider>
      <CacheProbe onClient={onClient} />
    </VendorQueryProvider>,
  );
  const old = client;
  const key = vendorQueryKeys.orderFreight('user-a', 'business-a', 'order-a');
  old.setQueryData(key, { prices: ['private'] });
  let finish!: (value: unknown) => void;
  const pending = old
    .fetchQuery({
      queryKey: key,
      staleTime: 0,
      queryFn: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    })
    .catch(() => undefined);
  authState.status = 'unauthenticated';
  view.rerender(
    <VendorQueryProvider>
      <CacheProbe onClient={onClient} />
    </VendorQueryProvider>,
  );
  await waitFor(() => expect(client).not.toBe(old));
  finish({ prices: ['late-private'] });
  await pending;
  expect(old.getQueryCache().getAll()).toHaveLength(0);
  expect(client.getQueryData(key)).toBeUndefined();
});

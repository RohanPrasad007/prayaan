import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { useCartAddition } from './use-cart-addition';
import { vendorQueryKeys } from './keys';
import { retireVendorRequests } from '@/lib/session-boundary';
const state = vi.hoisted(() => ({ add: vi.fn(), status: 'authenticated' }));
vi.mock('@/services', () => ({ cartService: { addToCart: state.add } }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: state.status,
    user: { id: 'user-a', business: { id: 'business-a' } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: 'business-a' }),
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.status = 'authenticated';
  state.add.mockResolvedValue({ itemCount: 1 });
});
function show() {
  const client = new QueryClient();
  for (const business of ['business-a', 'business-b']) {
    client.setQueryData(vendorQueryKeys.cart('user-a', business), {
      itemCount: 0,
    });
    client.setQueryData(vendorQueryKeys.cartValidation('user-a', business), {
      valid: true,
    });
  }
  return {
    ...renderHook(() => useCartAddition(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    }),
    client,
  };
}
it('adds using the selected business and invalidates only its cart and validation', async () => {
  const view = show();
  await act(async () => {
    await view.result.current.mutateAsync({ productId: 'lot', quantity: 3 });
  });
  expect(state.add).toHaveBeenCalledWith('lot', 3, 'business-a');
  expect(
    view.client.getQueryState(vendorQueryKeys.cart('user-a', 'business-a'))
      ?.isInvalidated,
  ).toBe(true);
  expect(
    view.client.getQueryState(
      vendorQueryKeys.cartValidation('user-a', 'business-a'),
    )?.isInvalidated,
  ).toBe(true);
  expect(
    view.client.getQueryState(vendorQueryKeys.cart('user-a', 'business-b'))
      ?.isInvalidated,
  ).toBe(false);
});
it('rejects writes after sign-out and never invents a successful cart', async () => {
  state.status = 'unauthenticated';
  const view = show();
  await expect(
    view.result.current.mutateAsync({ productId: 'lot', quantity: 1 }),
  ).rejects.toThrow('Sign in');
  expect(state.add).not.toHaveBeenCalled();
});
it('surfaces a rejected write without retrying or overwriting confirmed cache', async () => {
  state.add.mockRejectedValue(new Error('Stock changed'));
  const view = show();
  await expect(
    view.result.current.mutateAsync({ productId: 'lot', quantity: 1 }),
  ).rejects.toThrow('Stock changed');
  expect(state.add).toHaveBeenCalledOnce();
  expect(
    view.client.getQueryData(vendorQueryKeys.cart('user-a', 'business-a')),
  ).toEqual({ itemCount: 0 });
});
it('rejects an old cart completion after account retirement without invalidating a replacement scope', async () => {
  let finish!: (value: unknown) => void;
  state.add.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = show();
  const pending = view.result.current.mutateAsync({
    productId: 'lot',
    quantity: 1,
  });
  const rejected = expect(pending).rejects.toMatchObject({
    code: 'VENDOR_SESSION_CHANGED',
  });
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  retireVendorRequests();
  finish({ itemCount: 1 });
  await rejected;
  expect(
    view.client.getQueryState(vendorQueryKeys.cart('user-a', 'business-a'))
      ?.isInvalidated,
  ).toBe(false);
});

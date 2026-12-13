'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { cartService } from '@/services';
import {
  assertVendorSession,
  vendorSessionGeneration,
} from '@/lib/session-boundary';
import { vendorQueryKeys } from './keys';

export function useCartAddition() {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const client = useQueryClient();
  return useMutation({
    mutationKey: [...vendorQueryKeys.cart(user?.id ?? '', businessId), 'add'],
    retry: false,
    networkMode: 'always',
    mutationFn: async ({
      productId,
      quantity,
    }: {
      productId: string;
      quantity: number;
    }) => {
      if (status !== 'authenticated' || !user?.id || !businessId)
        throw new Error(
          'Sign in and select your business before adding to cart.',
        );
      const generation = vendorSessionGeneration();
      const result = await cartService.addToCart(
        productId,
        quantity,
        businessId,
      );
      assertVendorSession(generation);
      await Promise.all([
        client.invalidateQueries({
          queryKey: vendorQueryKeys.cart(user.id, businessId),
          exact: true,
        }),
        client.invalidateQueries({
          queryKey: vendorQueryKeys.cartValidation(user.id, businessId),
          exact: true,
        }),
      ]);
      assertVendorSession(generation);
      return result;
    },
  });
}

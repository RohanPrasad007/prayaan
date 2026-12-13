import { describe, expect, it } from 'vitest';
import { freightApiService } from './freight-api.service';

describe('connected freight API boundary', () => {
  it('requires server platform pricing after packing instead of a local estimate', async () => {
    await expect(
      freightApiService.estimateFreight({
        supplierGroups: [],
        deliveryDestination: 'Jaipur',
      }),
    ).rejects.toThrow(
      'Calculate VT freight on the order after the seller confirms packing',
    );
  });
});

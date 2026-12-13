import { BRAND_CONFIG } from '@/config/brand';
import type { FreightEstimateRequest } from '@/types/service-contracts';
import type { FreightEstimate } from '@/types/freight';

export const freightApiService = {
  async estimateFreight(
    _req: FreightEstimateRequest,
  ): Promise<FreightEstimate> {
    throw new Error(
      `Calculate ${BRAND_CONFIG.name} freight on the order after the seller confirms packing; prices are calculated by the API.`,
    );
  },
};

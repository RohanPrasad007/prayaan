import type {
  ReportVendorOrderDispute,
  VendorOrderDispute,
  VendorOrderDisputeDetail,
  VendorOrderDisputeUpdate,
} from '@vt/api-contract';
import { vtFetch } from '@/lib/api-client';

export const orderDisputeApiService = {
  async list(businessId: string): Promise<readonly VendorOrderDispute[]> {
    const result = await vtFetch<readonly VendorOrderDispute[]>(
      '/api/v1/order-disputes',
      { params: { businessId } },
    );
    return result.data;
  },
  async detail(disputeId: string): Promise<VendorOrderDisputeDetail> {
    const result = await vtFetch<VendorOrderDisputeDetail>(
      `/api/v1/order-disputes/${encodeURIComponent(disputeId)}`,
    );
    return result.data;
  },
  async report(input: ReportVendorOrderDispute): Promise<VendorOrderDispute> {
    const result = await vtFetch<VendorOrderDispute>('/api/v1/order-disputes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return result.data;
  },
  async reply(
    disputeId: string,
    input: VendorOrderDisputeUpdate,
  ): Promise<void> {
    await vtFetch(
      `/api/v1/order-disputes/${encodeURIComponent(disputeId)}/updates`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
};

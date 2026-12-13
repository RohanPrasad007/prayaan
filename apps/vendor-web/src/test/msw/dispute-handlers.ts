import { http, HttpResponse } from 'msw';
import type {
  VendorOrderDispute,
  VendorOrderDisputeDetail,
} from '@vt/api-contract';

export const disputeBusinessId = '00000000-0000-4000-8000-000000000201';
export const disputeId = '00000000-0000-4000-8000-000000000202';
export const dispute: VendorOrderDispute = {
  id: disputeId,
  order_id: '00000000-0000-4000-8000-000000000203',
  consignment_id: '00000000-0000-4000-8000-000000000204',
  buyer_business_id: disputeBusinessId,
  seller_business_id: '00000000-0000-4000-8000-000000000205',
  reported_by_business_id: disputeBusinessId,
  reported_by_auth_user_id: 'test-buyer',
  category: 'TRANSIT_DAMAGE',
  title: 'Damaged cartons',
  description: 'The delivered cartons were damaged during transport.',
  desired_outcome: 'INVESTIGATION',
  status: 'OPEN',
  triage_due_at: '2026-12-04T12:00:00.000Z',
  created_at: '2026-12-02T12:00:00.000Z',
  updated_at: '2026-12-02T12:00:00.000Z',
  order_public_ref: 'ORD-TEST-203',
};
export const disputeDetail: VendorOrderDisputeDetail = {
  ...dispute,
  updates: [
    {
      id: '00000000-0000-4000-8000-000000000206',
      dispute_id: disputeId,
      author_business_id: disputeBusinessId,
      author_auth_user_id: 'test-buyer',
      message: 'Please investigate the damaged cartons.',
      created_at: '2026-12-02T12:01:00.000Z',
    },
  ],
};

export const disputeHandlers = [
  http.get('*/api/v1/order-disputes', ({ request }) => {
    if (
      new URL(request.url).searchParams.get('businessId') !== disputeBusinessId
    ) {
      return HttpResponse.json(
        { error: { code: 'INVALID_BUSINESS', message: 'Unexpected business' } },
        { status: 400 },
      );
    }
    return HttpResponse.json({ data: [dispute] });
  }),
  http.get('*/api/v1/order-disputes/:id', ({ params }) =>
    params.id === disputeId
      ? HttpResponse.json({ data: disputeDetail })
      : HttpResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Dispute not found' } },
          { status: 404 },
        ),
  ),
  http.post('*/api/v1/order-disputes', async ({ request }) => {
    const body = (await request.json()) as {
      businessId?: string;
      orderId?: string;
      consignmentId?: string;
      category?: string;
      desiredOutcome?: string;
    };
    if (
      body.businessId !== disputeBusinessId ||
      body.orderId !== dispute.order_id ||
      body.consignmentId !== dispute.consignment_id ||
      body.category !== dispute.category ||
      body.desiredOutcome !== dispute.desired_outcome
    ) {
      return HttpResponse.json(
        { error: { code: 'INVALID_REPORT', message: 'Unexpected report' } },
        { status: 400 },
      );
    }
    return HttpResponse.json({ data: dispute }, { status: 201 });
  }),
  http.post(
    '*/api/v1/order-disputes/:id/updates',
    async ({ params, request }) => {
      const body = (await request.json()) as {
        businessId?: string;
        message?: string;
      };
      if (
        params.id !== disputeId ||
        body.businessId !== disputeBusinessId ||
        !body.message
      ) {
        return HttpResponse.json(
          { error: { code: 'INVALID_REPLY', message: 'Unexpected reply' } },
          { status: 400 },
        );
      }
      return HttpResponse.json(
        { data: { ...disputeDetail.updates[0], message: body.message } },
        { status: 201 },
      );
    },
  ),
];

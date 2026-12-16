import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  AddressChangeReview,
  type AddressChangeRequest,
} from '@vt/ui/components/address-change-review';

afterEach(cleanup);
const request: AddressChangeRequest = {
  id: 'change',
  consignment_id: 'consignment',
  buyer_business_id: 'buyer',
  initiator_business_id: 'buyer',
  location_side: 'DESTINATION',
  trip_id: 'trip',
  version: 4,
  status: 'PENDING',
  previous_location: { city: 'Mumbai' },
  proposed_location: {
    city: 'Pune',
    latitude: 18.52,
    longitude: 73.85,
    sourceLocationVersion: 2,
  },
  reason: 'Use the actual warehouse gate.',
  created_at: '2026-12-10T10:00:00Z',
  participant_business_ids: ['buyer', 'seller', 'fleet'],
  decisions: [
    {
      business_id: 'buyer',
      decision: 'APPROVE',
      note: 'Original proposal approval.',
      created_at: '',
    },
  ],
};
it('requires a note and acknowledgement, then submits the selected business and exact version', () => {
  const onDecision = vi.fn();
  render(
    <AddressChangeReview
      request={request}
      businessId="seller"
      busy={false}
      onDecision={onDecision}
    />,
  );
  const approve = screen.getByRole('button', {
    name: 'Approve for selected business',
  });
  expect(approve).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Review note' }), {
    target: { value: 'Reviewed the gate and commercial invalidation.' },
  });
  expect(approve).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(approve);
  expect(onDecision).toHaveBeenCalledWith('change', {
    businessId: 'seller',
    expectedVersion: 4,
    decision: 'APPROVE',
    note: 'Reviewed the gate and commercial invalidation.',
    acknowledgeInvalidation: true,
  });
  expect(
    screen.queryByRole('button', { name: 'Cancel proposal' }),
  ).not.toBeInTheDocument();
});
it('shows cancellation to the initiating seller for an origin correction and no duplicate approval', () => {
  render(
    <AddressChangeReview
      request={{
        ...request,
        location_side: 'ORIGIN',
        initiator_business_id: 'seller',
        decisions: [
          {
            business_id: 'seller',
            decision: 'APPROVE',
            note: 'Seller proposed this change.',
            created_at: '',
          },
        ],
      }}
      businessId="seller"
      busy={false}
      onDecision={vi.fn()}
    />,
  );
  expect(screen.getByText('Pickup gate change · Pending')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Cancel proposal' }),
  ).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Approve for selected business' }),
  ).not.toBeInTheDocument();
});
it('does not show mutation controls to members or on applied history', () => {
  const view = render(
    <AddressChangeReview
      request={request}
      businessId="seller"
      busy={false}
      canDecide={false}
      onDecision={vi.fn()}
    />,
  );
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  view.rerender(
    <AddressChangeReview
      request={{ ...request, status: 'APPLIED' }}
      businessId="seller"
      busy={false}
      onDecision={vi.fn()}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    'Recalculate and accept freight',
  );
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

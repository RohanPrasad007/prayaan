import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { orderApiService } from '@/services/api/order-api.service';
import { ConsignmentAssignment } from './consignment-assignment';
import { ConsignmentTransport } from './consignment-transport';
const id = (n: number) =>
  `550e8400-e29b-41d4-a716-${String(n).padStart(12, '0')}`;
const assigned = (n = 5, status = 'ACKNOWLEDGED') => ({
  id: id(n),
  trip_id: id(4),
  driver_id: id(6),
  vehicle_id: id(7),
  status,
  driver_name: null,
  vehicle_registration: null,
});
function adapt(assignment: any, extra: any = {}) {
  return orderApiService.adaptBackendOrder({
    id: id(1),
    buyer_business_id: id(2),
    status: 'CONFIRMED',
    items: [],
    consignments: [
      {
        id: id(3),
        seller_business_id: id(8),
        status: 'READY',
        items: [],
        assigned_truck: 'STALE-TRUCK',
        assigned_driver_name: 'Stale Driver',
        assigned_driver_phone: '+919876543210',
        ...extra.cargo,
      },
    ],
    journey: [
      {
        orderId: id(1),
        consignmentId: id(3),
        tripResolution: { state: 'RESOLVED', tripId: id(4) },
        trip: { id: id(4), status: 'ACKNOWLEDGED', assignment, ...extra.trip },
      },
    ],
    ...extra.order,
  }).consignments[0]!;
}
it('uses assignment IDs even with no display details, and never leaks stale flattened phone/name', () => {
  const cargo = adapt(assigned());
  expect(cargo.assignmentView?.state).toBe('ACKNOWLEDGED');
  expect(cargo.assignedDriverPhone).toBeUndefined();
  const refresh = vi.fn();
  render(
    <ConsignmentAssignment
      cargo={cargo}
      refreshing={false}
      onRefresh={refresh}
    />,
  );
  expect(
    screen.getByText('Assignment recorded; details unavailable'),
  ).toBeVisible();
  expect(
    screen.queryByText(/Not assigned|Stale Driver|STALE-TRUCK|9876543210/),
  ).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh assignment' }));
  expect(refresh).toHaveBeenCalledOnce();
});
it('maps authorized plate/name and pending acknowledgement without implying pickup', () => {
  const cargo = adapt({
    ...assigned(5, 'PENDING_ACK'),
    driver_name: 'Current Driver',
    vehicle_registration: 'RJ14AB1234',
  });
  render(
    <ConsignmentAssignment
      cargo={cargo}
      refreshing={false}
      onRefresh={() => {}}
    />,
  );
  expect(screen.getByText(/awaiting Driver acknowledgement/)).toBeVisible();
  expect(screen.getByText('Current Driver')).toBeVisible();
  expect(screen.getByText('RJ14AB1234')).toBeVisible();
  expect(
    screen.getByText('Assignment is not confirmation of pickup or loading.'),
  ).toBeVisible();
});
it('keeps no-assignment and ambiguous histories distinct', () => {
  expect(adapt(null).assignmentView?.state).toBe('UNASSIGNED');
  expect(
    adapt(assigned(), {
      trip: { assignmentHistory: [assigned(), assigned(9)] },
    }).assignmentView?.state,
  ).toBe('AMBIGUOUS');
  expect(
    adapt(assigned(), { trip: { assignmentResolution: 'UNAVAILABLE' } })
      .assignmentView?.state,
  ).toBe('UNAVAILABLE');
});
it('reassignment ignores retired latest rows and refuses inconsistent current readback', () => {
  const rows = [assigned(9, 'CANCELLED'), assigned()];
  expect(
    adapt(assigned(), { trip: { assignmentHistory: rows } }).assignmentView
      ?.assignment?.id,
  ).toBe(id(5));
  expect(
    adapt(assigned(9, 'CANCELLED'), { trip: { assignmentHistory: rows } })
      .assignmentView?.state,
  ).toBe('UNAVAILABLE');
  expect(
    adapt(
      { ...assigned(), driver_id: id(99) },
      { trip: { assignmentHistory: rows } },
    ).assignmentView?.state,
  ).toBe('UNAVAILABLE');
});
it('does not choose the first of contradictory duplicate current-trip projections', () => {
  const link = {
    orderId: id(1),
    consignmentId: id(3),
    trip: { id: id(4), status: 'ACKNOWLEDGED', assignment: assigned() },
  };
  const cargo = adapt(null, {
    order: {
      journey: [
        link,
        {
          ...link,
          trip: {
            ...link.trip,
            assignment: { ...assigned(), driver_id: id(90) },
          },
        },
      ],
    },
  });
  expect(cargo.assignmentView?.state).toBe('UNAVAILABLE');
  expect(cargo.assignedDriverName).toBeUndefined();
});
it('does not take another cargo or order assignment', () => {
  for (const identity of [{ consignmentId: id(99) }, { orderId: id(99) }]) {
    const cargo = adapt(null, {
      order: {
        journey: [
          {
            orderId: id(1),
            consignmentId: id(3),
            trip: { id: id(4), status: 'ACKNOWLEDGED', assignment: assigned() },
            ...identity,
          },
        ],
      },
    });
    expect(cargo.assignedTruck).toBeUndefined();
    expect(cargo.assignmentView?.assignment).toBeNull();
  }
});
it('retains seller-managed declared contact and disables refresh during a read', () => {
  const cargo = adapt(assigned(), {
    cargo: {
      seller_dispatch: {
        id: id(30),
        vehicle_registration: 'RJ14XY1234',
        driver_name: 'Declared Driver',
        driver_phone_e164: '+919876543219',
      },
    },
  });
  render(
    <ConsignmentAssignment
      cargo={cargo}
      refreshing={true}
      onRefresh={() => {}}
    />,
  );
  expect(cargo.assignmentView?.state).toBe('SELLER_MANAGED');
  expect(screen.getByText('Declared Driver')).toBeVisible();
  expect(screen.getByText(/9876543219/)).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Refresh assignment' }),
  ).toBeDisabled();
});
it('keeps the transport summary consistent and does not expose a legacy Fleet phone', () => {
  const cargo = { ...adapt(assigned()), assignedDriverPhone: '+919876543210' };
  render(<ConsignmentTransport order={{ consignments: [cargo] } as any} />);
  expect(screen.getByText('Assignment acknowledged')).toBeVisible();
  expect(screen.queryByRole('link', { name: /9876543210/ })).toBeNull();
});

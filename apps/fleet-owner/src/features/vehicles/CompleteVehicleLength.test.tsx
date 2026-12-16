import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CompleteVehicleLength } from './CompleteVehicleLength';
import { httpClient } from '@/api/client/httpClient';
const scope = vi.hoisted(() => ({ business: 'fleet' }));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
beforeEach(() => {
  scope.business = 'fleet';
});
afterEach(() => vi.restoreAllMocks());
const saved = {
  id: 'vehicle',
  owner_business_id: 'fleet',
  max_cargo_length_m: '5.50',
};
function fill() {
  fireEvent.change(
    screen.getByLabelText(
      'Measurement and fit audit note (20–1000 characters)',
    ),
    {
      target: {
        value:
          'Measured cargo bay length and reviewed the currently assigned packs.',
      },
    },
  );
  fireEvent.click(screen.getByRole('checkbox'));
}
it('requires measured consent and audit note, and sends only the narrow completion payload once', async () => {
  const post = vi.spyOn(httpClient, 'post').mockResolvedValue(saved),
    onSaved = vi.fn();
  render(
    <CompleteVehicleLength
      length="5.5"
      vehicleId="vehicle"
      businessId="fleet"
      onSaved={onSaved}
    />,
  );
  const action = screen.getByRole('button', {
    name: 'Complete missing length and recheck assignment',
  });
  expect(action).toBeDisabled();

  fill();
  fireEvent.click(action);
  fireEvent.click(action);
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(post).toHaveBeenCalledOnce();
  expect(post).toHaveBeenCalledWith(
    '/api/v1/vehicles/vehicle/complete-cargo-length',
    {
      maxCargoLengthM: 5.5,
      auditNote:
        'Measured cargo bay length and reviewed the currently assigned packs.',
      measuredAndReviewed: true,
    },
  );
});
it('shows server refusal without falling back to general specification updates', async () => {
  const post = vi
      .spyOn(httpClient, 'post')
      .mockRejectedValue(Error('Trip already started.')),
    patch = vi.spyOn(httpClient, 'patch'),
    onSaved = vi.fn();
  render(
    <CompleteVehicleLength
      length="5.5"
      vehicleId="vehicle"
      businessId="fleet"
      onSaved={onSaved}
    />,
  );
  fill();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Complete missing length and recheck assignment',
    }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Trip already started.',
  );
  expect(onSaved).not.toHaveBeenCalled();
  expect(patch).not.toHaveBeenCalled();
  expect(post).toHaveBeenCalledOnce();
});
it('ignores late completion after business scope changes', async () => {
  let finish!: (value: unknown) => void;
  vi.spyOn(httpClient, 'post').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const onSaved = vi.fn();
  render(
    <CompleteVehicleLength
      length="5.5"
      vehicleId="vehicle"
      businessId="fleet"
      onSaved={onSaved}
    />,
  );
  fill();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Complete missing length and recheck assignment',
    }),
  );
  scope.business = 'other';
  await act(async () => finish(saved));
  expect(onSaved).not.toHaveBeenCalled();
});
it('does not report success for a response belonging to a different vehicle', async () => {
  vi.spyOn(httpClient, 'post').mockResolvedValue({ ...saved, id: 'other' });
  const onSaved = vi.fn();
  render(
    <CompleteVehicleLength
      length="5.5"
      vehicleId="vehicle"
      businessId="fleet"
      onSaved={onSaved}
    />,
  );
  fill();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Complete missing length and recheck assignment',
    }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'could not be confirmed',
  );
  expect(onSaved).not.toHaveBeenCalled();
});

it('requires renewed measured confirmation when the entered length changes', () => {
  const props = { vehicleId: 'vehicle', businessId: 'fleet', onSaved: vi.fn() };
  const { rerender } = render(
    <CompleteVehicleLength {...props} length="5.5" />,
  );
  fill();
  expect(screen.getByRole('checkbox')).toBeChecked();
  rerender(<CompleteVehicleLength {...props} length="6.2" />);
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(
    screen.getByRole('button', {
      name: 'Complete missing length and recheck assignment',
    }),
  ).toBeDisabled();
  expect(screen.getByRole('textbox')).toHaveValue(
    'Measured cargo bay length and reviewed the currently assigned packs.',
  );
});

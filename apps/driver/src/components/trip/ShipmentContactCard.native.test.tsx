import { render, screen, fireEvent } from '@testing-library/react-native';
import { ShipmentContactCard, TripContactCard } from './ShipmentContactCard';
import { mapStopAddress } from '@/src/services/api/stopAddress';
import { openContactDialer } from '@/src/services/shipmentContact';
import type { Trip } from '@/src/models/trip';
jest.mock('@/src/services/shipmentContact', () => ({
  ...jest.requireActual('@/src/services/shipmentContact'),
  openContactDialer: jest.fn(),
}));
it('shows unavailable contacts with recovery guidance and no call button', async () => {
  await render(<ShipmentContactCard kind="pickup" />);
  expect(screen.getByText('Contact unavailable')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByText(/contact your fleet operator/)).toBeTruthy();
});
it('renders each pooled receiver independently and opens only the tapped number', async () => {
  const trip = {
    consignments: [
      {
        id: 'a',
        destination: {
          contactName: 'Receiver A',
          contactPhone: '+919876543210',
        },
      },
      {
        id: 'b',
        destination: {
          contactName: 'Receiver B',
          contactPhone: '+441234567890',
        },
      },
    ],
  } as Trip;
  await render(<TripContactCard trip={trip} kind="delivery" />);
  expect(screen.getByText('Receiver A')).toBeTruthy();
  expect(screen.getByText('Receiver B')).toBeTruthy();
  await fireEvent.press(
    screen.getByRole('button', { name: 'Call delivery contact +441234567890' }),
  );
  expect(openContactDialer).toHaveBeenCalledWith(
    expect.objectContaining({
      contactPerson: 'Receiver B',
      contactPhone: '+441234567890',
    }),
  );
});
it('does not require a contact name to make an authorized number callable', async () => {
  await render(
    <ShipmentContactCard
      kind="pickup"
      contact={mapStopAddress({ contactPhone: '9876543210' })}
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Call pickup contact +919876543210' }),
  ).toBeTruthy();
});

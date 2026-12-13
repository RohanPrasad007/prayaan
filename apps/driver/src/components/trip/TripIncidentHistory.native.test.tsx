import React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { TripIncidentHistory } from './TripIncidentHistory';
import { incidentRepository } from '@/src/repositories';
import { createError, createSuccess } from '@/src/models/common';
import type { IncidentReport } from '@/src/models';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void | (() => void)) => {
      useEffect(effect, [effect]);
    },
  };
});

jest.mock('lucide-react-native', () => ({
  AlertTriangle: () => null,
  ChevronRight: () => null,
}));

jest.mock('@/src/repositories', () => ({
  incidentRepository: {
    getIncidentsByTrip: jest.fn(),
  },
}));

const getIncidentsByTripMock =
  incidentRepository.getIncidentsByTrip as jest.Mock;

const sampleIncident: IncidentReport = {
  incidentId: 'inc-001',
  tripId: 'trip-1',
  category: 'breakdown',
  description: 'Rear axle tyre puncture near Cuttack bypass',
  evidenceIds: ['ev-1', 'ev-2'],
  status: 'submitted',
  reportedAt: '2026-12-06T03:00:00.000Z',
  triageDeadline: '2026-12-08T03:00:00.000Z',
  syncStatus: 'confirmed',
  updatedAt: '2026-12-06T03:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
});

it('shows loading state while fetching trip incidents', async () => {
  getIncidentsByTripMock.mockReturnValue(new Promise(() => {}));

  await render(<TripIncidentHistory tripId="trip-1" />);

  expect(screen.getByText('Loading incident history...')).toBeTruthy();
});

it('shows empty state only when server returns an empty incident list', async () => {
  getIncidentsByTripMock.mockResolvedValueOnce(createSuccess([]));

  await render(<TripIncidentHistory tripId="trip-1" />);

  await waitFor(() => {
    expect(screen.getByText('No Incidents Reported')).toBeTruthy();
  });
});

it('shows error and retry without falling back to empty history on failure or malformed response', async () => {
  getIncidentsByTripMock
    .mockResolvedValueOnce(
      createError('ERR_INCIDENT_READ', 'Invalid incident list response.', true),
    )
    .mockResolvedValueOnce(createSuccess([sampleIncident]));

  await render(<TripIncidentHistory tripId="trip-1" />);

  await waitFor(() => {
    expect(screen.getByText('Could Not Load Incidents')).toBeTruthy();
    expect(screen.getByText('Invalid incident list response.')).toBeTruthy();
  });
  expect(screen.queryByText('No Incidents Reported')).toBeNull();

  await fireEvent.press(
    screen.getByRole('button', { name: 'RETRY INCIDENT HISTORY' }),
  );

  await waitFor(() => {
    expect(screen.getByText('Breakdown')).toBeTruthy();
    expect(
      screen.getByText('Rear axle tyre puncture near Cuttack bypass'),
    ).toBeTruthy();
  });
});

it('renders incident details and navigates to incident detail screen on press', async () => {
  getIncidentsByTripMock.mockResolvedValueOnce(createSuccess([sampleIncident]));

  await render(<TripIncidentHistory tripId="trip-1" />);

  await waitFor(() => {
    expect(screen.getByText('Breakdown')).toBeTruthy();
    expect(screen.getByText('SUBMITTED')).toBeTruthy();
    expect(screen.getByText(/2 photos/)).toBeTruthy();
  });

  await fireEvent.press(
    screen.getByText('Rear axle tyre puncture near Cuttack bypass'),
  );

  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(app)/incident/[id]',
    params: { id: 'inc-001' },
  });
});

import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { EditVehiclePage } from './view';
import { vehicleService } from '@/services/vehicle.service';
import { httpClient } from '@/api/client/httpClient';
import {
  createErrorFeedback,
  createSuccessFeedback,
} from '@/services/operationFeedback';
import {
  referenceCategories,
  referenceModels,
} from '@/features/vehicles/referenceFixtures';
const scope = vi.hoisted(() => ({ user: 'owner', business: 'fleet' }));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
vi.mock('@/lib/navigation', () => ({
  useParams: () => ({ id: 'vehicle' }),
  useNavigate: () => vi.fn(),
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));
const vehicle = {
  id: 'vehicle',
  ownerBusinessId: 'fleet',
  registrationNumber: 'MH01AB1234',
  bodyType: 'Legacy custom body',
  categoryName: 'Legacy',
  makeModel: 'Legacy model',
  capacity: {
    payloadKg: 70,
    payloadTonnes: 0.07,
    volumeM3: 0.4,
    packageCapacity: 8,
  },
  status: 'AVAILABLE',
  specificationEditLocked: false,
  missingLengthCompletionAvailable: false,
  vehicleModelId: null,
  bodyTypeCode: null,
  fuelType: null,
};
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <EditVehiclePage />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  scope.user = 'owner';
  scope.business = 'fleet';
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) =>
      (path.endsWith('vehicle-categories')
        ? referenceCategories
        : referenceModels) as never,
  );
  vi.spyOn(vehicleService, 'getVehicleById').mockResolvedValue(
    vehicle as never,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('preserves a legacy custom body and actual small-vehicle capacity, then patches selected model/body/fuel', async () => {
  const update = vi
    .spyOn(vehicleService, 'safeUpdateVehicle')
    .mockResolvedValue(createSuccessFeedback(vehicle as never, 'Saved'));
  mount();
  expect(await screen.findByLabelText('Body description')).toHaveValue(
    'Legacy custom body',
  );
  expect(screen.getByTestId('edit-vehicle-payload')).toHaveValue(0.07);
  await screen.findByRole('option', { name: 'Specialized vehicles' });
  fireEvent.change(screen.getByLabelText('Vehicle Category'), {
    target: { value: 'SPECIALIZED' },
  });
  fireEvent.change(screen.getByLabelText('Reference Model'), {
    target: { value: referenceModels[1]!.id },
  });
  expect(screen.getByTestId('edit-vehicle-payload')).toHaveValue(0.07);
  expect(screen.getByTestId('edit-vehicle-volume')).toHaveValue(0.4);
  fireEvent.change(screen.getByLabelText('Confirmed Body Code'), {
    target: { value: 'TANKER' },
  });
  fireEvent.change(screen.getByLabelText('Propulsion / Fuel'), {
    target: { value: 'PETROL' },
  });
  fireEvent.click(screen.getByRole('button', { name: /SAVE CHANGES/i }));
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      'vehicle',
      expect.objectContaining({
        vehicleModelId: referenceModels[1]!.id,
        bodyTypeCode: 'TANKER',
        fuelType: 'PETROL',
        capacity: expect.objectContaining({ payloadKg: 70, volumeM3: 0.4 }),
      }),
    ),
  );
});
it('does not edit a vehicle from another active fleet workspace', async () => {
  vi.mocked(vehicleService.getVehicleById).mockResolvedValue({
    ...vehicle,
    ownerBusinessId: 'another',
  } as never);
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'different fleet workspace',
  );
  expect(screen.queryByLabelText('Body description')).not.toBeInTheDocument();
});
it('reports read failure with a retry instead of leaving an infinite loader', async () => {
  vi.mocked(vehicleService.getVehicleById).mockRejectedValueOnce(
    new Error('Offline'),
  );
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
  fireEvent.click(screen.getByRole('button', { name: 'Retry vehicle' }));
  expect(await screen.findByLabelText('Body description')).toHaveValue(
    'Legacy custom body',
  );
});

it('loads legacy missing length without guessing and saves the operator’s explicit measured length', async () => {
  const update = vi
    .spyOn(vehicleService, 'safeUpdateVehicle')
    .mockResolvedValue(createSuccessFeedback(vehicle as never, 'Saved'));
  mount();
  const input = await screen.findByLabelText('Usable cargo length (m)');
  expect(input).toHaveValue(null);
  fireEvent.change(input, { target: { value: '5.5' } });
  fireEvent.click(screen.getByRole('button', { name: /SAVE CHANGES/i }));
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      'vehicle',
      expect.objectContaining({ maxCargoLengthM: 5.5 }),
    ),
  );
});

it('shows only audited completion for an assigned missing length, explains the empty note, and never calls normal Save', async () => {
  vi.mocked(vehicleService.getVehicleById).mockResolvedValue({
    ...vehicle,
    specificationEditLocked: true,
    missingLengthCompletionAvailable: true,
  } as never);
  const update = vi.spyOn(vehicleService, 'safeUpdateVehicle');
  const post = vi.spyOn(httpClient, 'post').mockResolvedValue({
    id: 'vehicle',
    owner_business_id: 'fleet',
    max_cargo_length_m: '5.50',
  });
  mount();
  const length = await screen.findByLabelText('Usable cargo length (m)');
  expect(
    screen.queryByRole('button', { name: /SAVE CHANGES/i }),
  ).not.toBeInTheDocument();
  expect(screen.queryByTestId('edit-vehicle-payload')).not.toBeInTheDocument();
  fireEvent.change(length, { target: { value: '5.5' } });
  const submit = screen.getByRole('button', {
    name: 'Complete missing length and recheck assignment',
  });
  expect(submit).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent('currently 0');
  fireEvent.change(
    screen.getByLabelText(
      'Measurement and fit audit note (20–1000 characters)',
    ),
    {
      target: {
        value:
          'Measured internal bay length and reviewed the current assigned cargo.',
      },
    },
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    'Confirm that you measured',
  );
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(submit);
  await waitFor(() => expect(post).toHaveBeenCalledOnce());
  expect(post).toHaveBeenCalledWith(
    '/api/v1/vehicles/vehicle/complete-cargo-length',
    expect.objectContaining({
      maxCargoLengthM: 5.5,
      measuredAndReviewed: true,
    }),
  );
  expect(update).not.toHaveBeenCalled();
});
it('locks an existing measurement on an assigned truck without offering completion', async () => {
  vi.mocked(vehicleService.getVehicleById).mockResolvedValue({
    ...vehicle,
    maxCargoLengthM: 5.5,
  } as never);
  vi.mocked(vehicleService.getVehicleById).mockResolvedValue({
    ...vehicle,
    maxCargoLengthM: 5.5,
    specificationEditLocked: true,
    missingLengthCompletionAvailable: true,
  } as never);
  mount();
  expect(
    await screen.findByText(/An existing measurement cannot be replaced/),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /SAVE CHANGES/i }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText('Usable cargo length (m)'),
  ).not.toBeInTheDocument();
});
it('does not offer missing-length completion after departure', async () => {
  vi.mocked(vehicleService.getVehicleById).mockResolvedValue({
    ...vehicle,
    specificationEditLocked: true,
    missingLengthCompletionAvailable: false,
  } as never);
  mount();
  expect(
    await screen.findByText(/trip has started or needs operational review/),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Complete missing length/i }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /SAVE CHANGES/i }),
  ).not.toBeInTheDocument();
});
it('fails closed when assignment status cannot load and retries explicitly', async () => {
  vi.mocked(vehicleService.getVehicleById).mockRejectedValueOnce(
    new Error('Assignment status unavailable'),
  );
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Assignment status unavailable',
  );
  expect(
    screen.queryByRole('button', { name: /SAVE CHANGES/i }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry vehicle' }));
  expect(
    await screen.findByRole('button', { name: /SAVE CHANGES/i }),
  ).toBeInTheDocument();
});
it('refreshes assigned state before exposing idle editing after cancellation', async () => {
  vi.mocked(vehicleService.getVehicleById)
    .mockResolvedValueOnce({
      ...vehicle,
      specificationEditLocked: true,
      missingLengthCompletionAvailable: true,
    } as never)
    .mockResolvedValue(vehicle as never);
  mount();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Reload assignment status' }),
  );
  expect(
    await screen.findByRole('button', { name: /SAVE CHANGES/i }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Complete missing length/i }),
  ).not.toBeInTheDocument();
});

it('keeps editing closed when the backend does not supply authoritative edit flags', async () => {
  vi.mocked(vehicleService.getVehicleById).mockResolvedValue({
    ...vehicle,
    specificationEditLocked: undefined,
  } as never);
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'assignment status could not be confirmed',
  );
  expect(
    screen.queryByRole('button', { name: /SAVE CHANGES/i }),
  ).not.toBeInTheDocument();
});

it('allows idle edits without optional model metadata and retains measured draft after a server failure', async () => {
  vi.mocked(vehicleService.getVehicleById).mockResolvedValue({
    ...vehicle,
    categoryName: '',
    makeModel: '',
  } as never);
  const update = vi
    .spyOn(vehicleService, 'safeUpdateVehicle')
    .mockResolvedValue(
      createErrorFeedback('Vehicle changed. Refresh before retrying.'),
    );
  mount();
  const payload = await screen.findByTestId('edit-vehicle-payload');
  fireEvent.change(payload, { target: { value: '12.345' } });
  fireEvent.click(screen.getByRole('button', { name: /SAVE CHANGES/i }));
  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(payload).toHaveValue(12.345);
  expect(screen.getByLabelText('Body description')).toHaveValue(
    'Legacy custom body',
  );
  expect(screen.getByText('12.345 tonnes = 12,345 kg')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /SAVE CHANGES/i })).toBeEnabled();
});

import { httpClient } from '@/api/client/httpClient';
import {
  referenceCategories,
  referenceModels,
} from '@/features/vehicles/referenceFixtures';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { AddVehiclePage } from './view';
import { subscriptionService } from '@/services/subscription.service';
import { vehicleService } from '@/services/vehicle.service';
import { VEHICLE_REGISTRATION_MESSAGE } from '@/api/client/apiError';
import {
  createErrorFeedback,
  createSuccessFeedback,
} from '@/services/operationFeedback';
const scope = vi.hoisted(() => ({
  userId: 'user-a',
  businessId: 'business-a',
  navigate: vi.fn(),
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.userId } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  isValidUuid: (value: string) =>
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value),
  apiOwnerRepository: {
    getActiveBusinessId: () => scope.businessId,
    getCurrentWorkspaceId: () => scope.businessId,
  },
}));
vi.mock('@/lib/navigation', async () => ({
  ...(await vi.importActual<typeof import('@/lib/navigation')>(
    '@/lib/navigation',
  )),
  useNavigate: () => scope.navigate,
}));
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) =>
      (path.endsWith('vehicle-categories')
        ? referenceCategories
        : referenceModels) as never,
  );
  scope.userId = 'user-a';
  scope.businessId = 'business-a';
  scope.navigate.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const element = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AddVehiclePage />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { client, element, ...render(element()) };
}
function fill() {
  fireEvent.change(screen.getByLabelText('Usable cargo length (m) *'), {
    target: { value: '5.5' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-body-type'), {
    target: { value: 'Closed container' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-registration'), {
    target: { value: 'MH-01-1234' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-category'), {
    target: { value: '' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-package-capacity'), {
    target: { value: '20' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-payload'), {
    target: { value: '10' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-volume'), {
    target: { value: '20' },
  });
}
it('maps the real HTTP duplicate envelope through repository/service to focused inline feedback and a corrected retry', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as never);
  // Keep reference reads mocked, but exercise the real POST transport, repository and service.
  const posts = vi
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({
        error: {
          code: 'VEHICLE_REGISTRATION_EXISTS',
          message: VEHICLE_REGISTRATION_MESSAGE,
          field: 'registrationNumber',
        },
      }),
      headers: new Headers({ 'X-Request-ID': 'controlled-duplicate' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        data: {
          id: 'controlled-vehicle',
          owner_business_id: 'business-a',
          registration_number: 'MH02AB5678',
          status: 'AVAILABLE',
          payload_capacity_kg: 10000,
          volumetric_capacity_m3: 20,
          body_type: 'CLOSED_CONTAINER',
        },
      }),
    });
  vi.stubGlobal('fetch', posts);
  mount();
  await waitFor(() =>
    expect(screen.getByTestId('save-vehicle-btn')).toBeEnabled(),
  );
  fill();
  fireEvent.click(screen.getByTestId('save-vehicle-btn'));
  const error = await screen.findByTestId('reg-error');
  expect(error).toHaveTextContent(VEHICLE_REGISTRATION_MESSAGE);
  const input = screen.getByTestId('add-vehicle-registration');
  expect(input).toHaveValue('MH-01-1234');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAttribute(
    'aria-describedby',
    'vehicle-registration-error',
  );
  expect(input).toHaveFocus();
  expect(screen.getByTestId('operation-feedback-banner')).toHaveTextContent(
    VEHICLE_REGISTRATION_MESSAGE,
  );
  expect(scope.navigate).not.toHaveBeenCalled();
  expect(screen.queryByText(/view existing vehicle/i)).toBeNull();
  fireEvent.change(input, { target: { value: 'MH02AB5678' } });
  await waitFor(() => expect(screen.queryByTestId('reg-error')).toBeNull());
  expect(screen.queryByTestId('operation-feedback-banner')).toBeNull();
  fireEvent.click(screen.getByTestId('save-vehicle-btn'));
  await waitFor(() => expect(scope.navigate).toHaveBeenCalledTimes(1));
  expect(posts).toHaveBeenCalledTimes(2);
  expect(JSON.parse(posts.mock.calls[1]![1].body).registrationNumber).toBe(
    'MH02AB5678',
  );
});
it('does not label unrelated HTTP409, network or server failures as duplicate plates', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as never);
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({
        error: { code: 'OTHER_CONFLICT', message: 'Resource conflict' },
      }),
    })
    .mockRejectedValueOnce(Error('Network lost'))
    .mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Server unavailable; retry later',
        },
      }),
    });
  vi.stubGlobal('fetch', fetcher);
  mount();
  await waitFor(() =>
    expect(screen.getByTestId('save-vehicle-btn')).toBeEnabled(),
  );
  fill();
  for (const expected of ['Refresh', 'Network lost', 'Server unavailable']) {
    fireEvent.click(screen.getByTestId('save-vehicle-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('operation-feedback-banner')).toHaveTextContent(
        expected,
      ),
    );
    expect(screen.queryByTestId('reg-error')).toBeNull();
    expect(screen.getByTestId('add-vehicle-registration')).toHaveValue(
      'MH-01-1234',
    );
  }
  expect(scope.navigate).not.toHaveBeenCalled();
});
it('ignores a late actual duplicate HTTP response after an account and workspace switch', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as never);
  let resolve!: (value: unknown) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise((r) => (resolve = r))),
  );
  const view = mount();
  await waitFor(() =>
    expect(screen.getByTestId('save-vehicle-btn')).toBeEnabled(),
  );
  fill();
  fireEvent.click(screen.getByTestId('save-vehicle-btn'));
  await waitFor(() => expect(resolve).toBeTypeOf('function'));
  scope.userId = 'user-b';
  scope.businessId = 'business-b';
  view.rerender(view.element());
  await act(async () =>
    resolve({
      ok: false,
      status: 409,
      json: async () => ({
        error: {
          code: 'VEHICLE_REGISTRATION_EXISTS',
          message: VEHICLE_REGISTRATION_MESSAGE,
          field: 'registrationNumber',
        },
      }),
    }),
  );
  expect(screen.queryByTestId('reg-error')).toBeNull();
  expect(screen.queryByTestId('operation-feedback-banner')).toBeNull();
  expect(screen.getByTestId('add-vehicle-registration')).toHaveValue('');
  expect(scope.navigate).not.toHaveBeenCalled();
});
it('retries entitlement without discarding entered values and gates loading/error states', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ status: 'ACTIVE' } as any);
  mount();
  fill();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Your entries are kept',
  );
  expect(screen.getByTestId('save-vehicle-btn')).toBeDisabled();
  fireEvent.click(screen.getByText('Retry subscription check'));
  await waitFor(() =>
    expect(screen.getByTestId('save-vehicle-btn')).toBeEnabled(),
  );
  expect(screen.getByTestId('add-vehicle-registration')).toHaveValue(
    'MH-01-1234',
  );
});
it('isolates form values and entitlement reads across workspace switches', async () => {
  let resolveA!: (value: any) => void;
  vi.spyOn(subscriptionService, 'getCurrentSubscription')
    .mockReturnValueOnce(
      new Promise((r) => {
        resolveA = r;
      }),
    )
    .mockResolvedValueOnce({ status: 'LOCKED' } as any);
  const view = mount();
  fill();
  scope.businessId = 'business-b';
  view.rerender(view.element());
  await screen.findByText(/An active fleet subscription is required/);
  await act(async () => resolveA({ status: 'ACTIVE' }));
  expect(screen.getByTestId('add-vehicle-registration')).toHaveValue('');
  expect(screen.getByTestId('save-vehicle-btn')).toBeDisabled();
  expect(
    view.client.getQueryData([
      'fleet',
      'vehicle-subscription',
      'user-a',
      'business-b',
    ]),
  ).toMatchObject({ status: 'LOCKED' });
});
it('keeps rejected values, maps field errors and does not navigate', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as any);
  const register = vi
    .spyOn(vehicleService, 'safeRegisterVehicle')
    .mockResolvedValue(
      createErrorFeedback('Registration rejected', {
        fieldErrors: { registrationNumber: 'Already registered' },
      }),
    );
  mount();
  await waitFor(() =>
    expect(screen.getByTestId('save-vehicle-btn')).toBeEnabled(),
  );
  fill();
  fireEvent.click(screen.getByTestId('save-vehicle-btn'));
  expect(await screen.findByTestId('reg-error')).toHaveTextContent(
    'Already registered',
  );
  expect(screen.getByTestId('add-vehicle-registration')).toHaveValue(
    'MH-01-1234',
  );
  expect(register).toHaveBeenCalledWith(
    expect.objectContaining({ ownerBusinessId: 'business-a' }),
  );
  expect(scope.navigate).not.toHaveBeenCalled();
});
it('submits once and invalidates only the captured scope without a late redirect after switching', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as any);
  let resolve!: (value: any) => void;
  const register = vi
    .spyOn(vehicleService, 'safeRegisterVehicle')
    .mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
  const view = mount();
  const invalidate = vi.spyOn(view.client, 'invalidateQueries');
  await waitFor(() =>
    expect(screen.getByTestId('save-vehicle-btn')).toBeEnabled(),
  );
  fill();
  fireEvent.click(screen.getByTestId('save-vehicle-btn'));
  fireEvent.click(screen.getByTestId('save-vehicle-btn'));
  await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
  scope.userId = 'user-b';
  scope.businessId = 'business-b';
  view.rerender(view.element());
  await act(async () =>
    resolve(createSuccessFeedback({ id: 'vehicle-a' } as any, 'Registered A')),
  );
  expect(scope.navigate).not.toHaveBeenCalled();
  expect(screen.queryByText('Registered A')).not.toBeInTheDocument();
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ['fleet', 'vehicles', 'user-a', 'business-a'],
  });
  expect(screen.getByTestId('add-vehicle-registration')).toHaveValue('');
});

it('registers the selected reference and confirmed body/fuel without inventing numeric capacity', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as never);
  const register = vi
    .spyOn(vehicleService, 'safeRegisterVehicle')
    .mockResolvedValue(
      createSuccessFeedback({ id: 'vehicle' } as never, 'Registered'),
    );
  mount();
  await screen.findByRole('option', { name: 'Micro and last mile' });
  fireEvent.change(screen.getByLabelText('Vehicle Category'), {
    target: { value: 'MICRO_LAST_MILE' },
  });
  fireEvent.change(screen.getByLabelText('Manufacturer'), {
    target: { value: 'Cargo Maker' },
  });
  fireEvent.change(screen.getByLabelText('Reference Model'), {
    target: { value: referenceModels[0]!.id },
  });
  expect(screen.getByText(/50–100 kg/)).toBeInTheDocument();
  expect(screen.getByTestId('add-vehicle-payload')).toHaveValue(null);
  expect(screen.getByTestId('add-vehicle-volume')).toHaveValue(null);
  fireEvent.change(screen.getByLabelText('Confirmed Body Code'), {
    target: { value: 'TWO_WHEELER' },
  });
  fireEvent.change(screen.getByLabelText('Propulsion / Fuel'), {
    target: { value: 'MANUAL' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-registration'), {
    target: { value: 'MH01AB1234' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-package-capacity'), {
    target: { value: '8' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-payload'), {
    target: { value: '0.07' },
  });
  fireEvent.change(screen.getByLabelText('Usable cargo length (m) *'), {
    target: { value: '1.2' },
  });
  fireEvent.change(screen.getByTestId('add-vehicle-volume'), {
    target: { value: '0.4' },
  });
  fireEvent.click(screen.getByRole('button', { name: /REGISTER VEHICLE/i }));
  await waitFor(() =>
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicleModelId: referenceModels[0]!.id,
        bodyTypeCode: 'TWO_WHEELER',
        fuelType: 'MANUAL',
        capacity: expect.objectContaining({
          payloadKg: 70,
          payloadTonnes: 0.07,
          volumeM3: 0.4,
        }),
      }),
    ),
  );
});

it.each(['', '0', '-1', '1.234'])(
  'does not register an absent or invalid usable length: %s',
  async (length) => {
    vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
      status: 'ACTIVE',
    } as never);
    const create = vi
      .spyOn(vehicleService, 'safeRegisterVehicle')
      .mockResolvedValue(createSuccessFeedback({} as never, 'Saved'));
    mount();
    await waitFor(() =>
      expect(screen.getByTestId('save-vehicle-btn')).toBeEnabled(),
    );
    fill();
    fireEvent.change(screen.getByLabelText('Usable cargo length (m) *'), {
      target: { value: length },
    });
    fireEvent.click(screen.getByTestId('save-vehicle-btn'));
    await screen.findByText(/Enter actual usable cargo length/);
    expect(create).not.toHaveBeenCalled();
  },
);

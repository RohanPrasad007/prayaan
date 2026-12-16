import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DriverDetailPage } from './view';
import { driverService, vehicleService } from '@/services';
import { assignmentService } from '@/services/assignment.service';
import {
  createSuccessFeedback,
  createErrorFeedback,
} from '@/services/operationFeedback';
const scope = vi.hoisted(() => ({ user: 'actor', business: 'fleet' }));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
vi.mock('@/components/common/DriverApprovalSummary', () => ({
  DriverApprovalSummary: () => null,
}));
vi.mock('@/lib/navigation', () => ({
  useParams: () => ({ id: 'driver' }),
  useNavigate: () => vi.fn(),
  Link: ({ to, children }: any) => <a href={to}>{children}</a>,
}));
const d = {
  id: 'driver',
  ownerBusinessId: 'fleet',
  publicRef: 'DRV-Original',
  fullName: 'Original Driver',
  phoneE164: '',
  email: 'original@example.test',
  status: 'OFF_DUTY',
  activationStatus: 'PENDING_ACTIVATION',
  kycStatus: 'REJECTED',
  dutyStatus: 'off_duty',
  createdAt: '',
} as const;
beforeEach(() => {
  scope.user = 'actor';
  scope.business = 'fleet';
  vi.spyOn(driverService, 'getDriverById').mockResolvedValue(d as never);
  vi.spyOn(vehicleService, 'listVehicles').mockResolvedValue([]);
  vi.spyOn(assignmentService, 'listAssignments').mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('retains pending activation independently from off duty and shows missing contact honestly', async () => {
  render(<DriverDetailPage />);
  expect(
    await screen.findByTestId('driver-app-status-badge'),
  ).toHaveTextContent('Activation pending');
  expect(screen.getByTestId('driver-masked-phone')).toHaveTextContent(
    'Not recorded',
  );
  expect(screen.getByTestId('generate-activation-code-btn')).toBeEnabled();
});
it('does not treat a generic activation conflict as proof of account activation', async () => {
  vi.spyOn(driverService, 'safeGenerateActivationCode').mockResolvedValue(
    createErrorFeedback('Operation conflict', { code: 'BUSINESS_CONFLICT' }),
  );
  render(<DriverDetailPage />);
  fireEvent.click(await screen.findByTestId('generate-activation-code-btn'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Refresh the profile',
  );
  expect(screen.getByTestId('driver-app-status-badge')).toHaveTextContent(
    'Activation pending',
  );
});
it('preserves full profile after the actual partial email response', async () => {
  vi.spyOn(driverService, 'safeUpdateDriverEmail').mockResolvedValue(
    createSuccessFeedback(
      { id: 'driver', email: 'changed@example.test' } as never,
      'Saved',
    ),
  );
  render(<DriverDetailPage />);
  fireEvent.click(await screen.findByTestId('edit-email-btn'));
  fireEvent.change(screen.getByTestId('edit-email-input'), {
    target: { value: 'changed@example.test' },
  });
  fireEvent.click(screen.getByTestId('save-email-btn'));
  await waitFor(() =>
    expect(screen.getByTestId('driver-email-display')).toHaveTextContent(
      'changed@example.test',
    ),
  );
  expect(
    screen.getByRole('heading', { name: 'Original Driver' }),
  ).toBeInTheDocument();
  expect(screen.getByTestId('driver-app-status-badge')).toHaveTextContent(
    'Activation pending',
  );
});
it('keeps profile readable when optional vehicles and assignment checks fail', async () => {
  vi.mocked(vehicleService.listVehicles).mockRejectedValue(
    Error('Vehicles unavailable'),
  );
  vi.mocked(assignmentService.listAssignments).mockRejectedValue(
    Error('Assignments unavailable'),
  );
  render(<DriverDetailPage />);
  expect(
    await screen.findByRole('heading', { name: 'Original Driver' }),
  ).toBeInTheDocument();
  expect(screen.getByTestId('save-association-btn')).toBeDisabled();
  expect(
    screen.getByText('Assignment check unavailable or incomplete'),
  ).toBeInTheDocument();
});
it('refuses a different business profile', async () => {
  vi.mocked(driverService.getDriverById).mockResolvedValue({
    ...d,
    ownerBusinessId: 'foreign',
  } as never);
  render(<DriverDetailPage />);
  expect(
    await screen.findByText(
      'This Driver belongs to a different fleet workspace.',
    ),
  ).toBeInTheDocument();
  expect(
    screen.queryByTestId('generate-activation-code-btn'),
  ).not.toBeInTheDocument();
});
it('retires late activation code on actor/business replacement and sends no duplicate', async () => {
  let finish!: (value: any) => void;
  const generate = vi
    .spyOn(driverService, 'safeGenerateActivationCode')
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  const { rerender } = render(<DriverDetailPage />);
  const action = await screen.findByTestId('generate-activation-code-btn');
  fireEvent.click(action);
  fireEvent.click(action);
  expect(generate).toHaveBeenCalledOnce();
  scope.user = 'second';
  scope.business = 'second-fleet';
  vi.mocked(driverService.getDriverById).mockResolvedValue({
    ...d,
    ownerBusinessId: 'second-fleet',
    fullName: 'Second Driver',
  } as never);
  rerender(<DriverDetailPage />);
  await screen.findByRole('heading', { name: 'Second Driver' });
  await act(async () =>
    finish(
      createSuccessFeedback(
        { code: 'A'.repeat(32), expiresInHours: 24 },
        'Generated',
      ),
    ),
  );
  expect(
    screen.queryByTestId('driver-activation-code'),
  ).not.toBeInTheDocument();
});

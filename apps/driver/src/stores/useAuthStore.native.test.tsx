import { useAuthStore } from './useAuthStore';
import { authRepository, driverRepository } from '@/src/repositories';
import { createSuccess, createError } from '@/src/models/common';
import type { DriverProfile, DriverSession } from '@/src/models';

jest.mock('@/src/repositories', () => ({
  authRepository: {
    getCurrentSession: jest.fn(),
    getAuthenticatedDriver: jest.fn(),
    signOut: jest.fn(),
  },
  driverRepository: {
    getKYCStatus: jest.fn(),
    updateDutyStatus: jest.fn(),
    clearLocalSession: jest.fn(),
  },
}));
jest.mock('../services/pushNotificationService', () => ({
  PushNotificationService: {
    registerDevice: jest.fn(async () => {}),
    unregisterDevice: jest.fn(async () => {}),
  },
}));
const session = {
  driverId: 'a',
  expiresAt: '2099-01-01T00:00:00Z',
} as DriverSession;
const driver = {
  driverId: 'a',
  kycStatus: 'approved',
  dutyStatus: 'active',
} as DriverProfile;
beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    session: null,
    driver: null,
    kycCase: null,
    resolutionStatus: 'idle',
    error: null,
  });
  jest
    .mocked(authRepository.getCurrentSession)
    .mockResolvedValue(createSuccess(session));
  jest
    .mocked(authRepository.getAuthenticatedDriver)
    .mockResolvedValue(createSuccess(driver));
  jest
    .mocked(driverRepository.getKYCStatus)
    .mockResolvedValue(createSuccess(null as any));
  jest
    .mocked(authRepository.signOut)
    .mockResolvedValue(createSuccess(undefined));
});
it('restores an approved Driver on a cold route and deduplicates concurrent restores', async () => {
  const first = useAuthStore.getState().resolveSession();
  const second = useAuthStore.getState().resolveSession();
  expect(first).toBe(second);
  expect(useAuthStore.getState().driver).toBeNull();
  await first;
  expect(useAuthStore.getState()).toMatchObject({
    driver,
    resolutionStatus: 'authenticated_approved',
  });
  expect(authRepository.getCurrentSession).toHaveBeenCalledTimes(1);
});
it.each(['pending', 'submitted', 'rejected'] as const)(
  'keeps genuine %s KYC restricted',
  async (kycStatus) => {
    jest
      .mocked(authRepository.getAuthenticatedDriver)
      .mockResolvedValue(createSuccess({ ...driver, kycStatus }));
    expect(await useAuthStore.getState().resolveSession()).toMatchObject({
      status: 'authenticated_kyc_pending',
      targetRoute: '/(app)/kyc',
    });
  },
);
it.each(['session', 'profile'])(
  'offers retry on a transient %s failure without signing out',
  async (stage) => {
    const failure = createError<any>(
      'NETWORK_ERROR',
      'Connection unavailable',
      true,
    );
    if (stage === 'session')
      jest.mocked(authRepository.getCurrentSession).mockResolvedValue(failure);
    else
      jest
        .mocked(authRepository.getAuthenticatedDriver)
        .mockResolvedValue(failure);
    expect(await useAuthStore.getState().resolveSession()).toMatchObject({
      status: 'error',
    });
    expect(authRepository.signOut).not.toHaveBeenCalled();
    expect(useAuthStore.getState().driver).toBeNull();
  },
);
it('does not restore an old profile over a newly authenticated account', async () => {
  let finish!: (value: any) => void;
  jest.mocked(authRepository.getAuthenticatedDriver).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const pending = useAuthStore.getState().resolveSession();
  await Promise.resolve();
  const other = { ...driver, driverId: 'b', kycStatus: 'pending' as const };
  useAuthStore
    .getState()
    .setAuthenticatedSession({ ...session, driverId: 'b' }, other);
  finish(createSuccess(driver));
  await pending;
  expect(useAuthStore.getState()).toMatchObject({
    driver: other,
    resolutionStatus: 'authenticated_kyc_pending',
  });
});
it('does not resurrect a profile after sign-out during restoration', async () => {
  let finish!: (value: any) => void;
  jest.mocked(authRepository.getAuthenticatedDriver).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const pending = useAuthStore.getState().resolveSession();
  await Promise.resolve();
  await useAuthStore.getState().signOut();
  finish(createSuccess(driver));
  await pending;
  expect(useAuthStore.getState()).toMatchObject({
    driver: null,
    resolutionStatus: 'signed_out',
  });
});

it('rejects mismatched session/profile identities without committing either profile', async () => {
  jest
    .mocked(authRepository.getAuthenticatedDriver)
    .mockResolvedValue(createSuccess({ ...driver, driverId: 'different' }));
  expect(await useAuthStore.getState().resolveSession()).toMatchObject({
    status: 'error',
  });
  expect(useAuthStore.getState().driver).toBeNull();
});
it('retains suspension restrictions after reload', async () => {
  jest
    .mocked(authRepository.getAuthenticatedDriver)
    .mockResolvedValue(createSuccess({ ...driver, dutyStatus: 'suspended' }));
  expect(await useAuthStore.getState().resolveSession()).toMatchObject({
    status: 'suspended',
  });
});
it('routes a genuinely missing session to sign-in rather than KYC', async () => {
  jest
    .mocked(authRepository.getCurrentSession)
    .mockResolvedValue(createSuccess(null));
  expect(await useAuthStore.getState().resolveSession()).toMatchObject({
    status: 'signed_out',
    targetRoute: '/(auth)/sign-in',
  });
  expect(authRepository.getAuthenticatedDriver).not.toHaveBeenCalled();
});

it('clears private state immediately and never overwrites a replacement account after delayed logout', async () => {
  let finish!: (value: any) => void;
  jest.mocked(authRepository.signOut).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  useAuthStore.getState().setAuthenticatedSession(session, driver);
  const pending = useAuthStore.getState().signOut();
  expect(useAuthStore.getState()).toMatchObject({
    session: null,
    driver: null,
    kycCase: null,
    resolutionStatus: 'signed_out',
  });
  expect(driverRepository.clearLocalSession).toHaveBeenCalled();
  const other = { ...driver, driverId: 'b' };
  useAuthStore
    .getState()
    .setAuthenticatedSession({ ...session, driverId: 'b' }, other);
  finish(createSuccess(undefined));
  await pending;
  expect(useAuthStore.getState().driver).toEqual(other);
});
it('does not apply a late duty mutation to a replacement Driver', async () => {
  let finish!: (value: any) => void;
  jest.mocked(driverRepository.updateDutyStatus).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  useAuthStore.getState().setAuthenticatedSession(session, driver);
  const pending = useAuthStore.getState().updateDutyStatus('break');
  const other = { ...driver, driverId: 'b' };
  useAuthStore
    .getState()
    .setAuthenticatedSession({ ...session, driverId: 'b' }, other);
  finish(createSuccess(undefined));
  expect(await pending).toBe(false);
  expect(useAuthStore.getState().driver).toEqual(other);
});

it('retains actionable server suspension errors', async () => {
  jest
    .mocked(authRepository.getCurrentSession)
    .mockResolvedValue(
      createError('DRIVER_SUSPENDED', 'Contact your Fleet operator.', false),
    );
  expect(await useAuthStore.getState().resolveSession()).toMatchObject({
    status: 'suspended',
    error: { code: 'DRIVER_SUSPENDED', retryable: false },
  });
  expect(driverRepository.clearLocalSession).toHaveBeenCalled();
});

it('never publishes approved access after identity validation fails during KYC refresh', async () => {
  jest
    .mocked(driverRepository.getKYCStatus)
    .mockResolvedValue(
      createError('DRIVER_SESSION_BINDING_REQUIRED', 'Sign in again.', false),
    );
  expect(await useAuthStore.getState().resolveSession()).toMatchObject({
    status: 'error',
    error: { code: 'DRIVER_SESSION_BINDING_REQUIRED' },
  });
  expect(useAuthStore.getState().driver).toBeNull();
  expect(driverRepository.clearLocalSession).toHaveBeenCalled();
});

it.each([
  'DRIVER_INVITATION_REQUIRED',
  'DRIVER_SESSION_BINDING_REQUIRED',
  'DRIVER_IDENTITY_INVALID',
  'NETWORK_ERROR',
])(
  'clears cached KYC assets for %s without silently binding or signing out',
  async (code) => {
    useAuthStore.getState().setAuthenticatedSession(session, driver);
    jest
      .mocked(authRepository.getCurrentSession)
      .mockResolvedValue(
        createError(code, 'Actionable guidance', code === 'NETWORK_ERROR'),
      );
    expect(await useAuthStore.getState().resolveSession()).toMatchObject({
      status: 'error',
      error: { code },
    });
    expect(useAuthStore.getState().driver).toBeNull();
    expect(driverRepository.clearLocalSession).toHaveBeenCalledTimes(1);
    expect(authRepository.signOut).not.toHaveBeenCalled();
  },
);

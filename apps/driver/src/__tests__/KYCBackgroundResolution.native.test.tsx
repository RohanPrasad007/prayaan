import { useAuthStore } from '../stores/useAuthStore';
import { authRepository, driverRepository } from '../repositories';
jest.mock('../repositories', () => ({
  authRepository: {
    getCurrentSession: jest.fn(),
    getAuthenticatedDriver: jest.fn(),
    signOut: jest.fn(),
  },
  driverRepository: { getKYCStatus: jest.fn(), clearLocalSession: jest.fn() },
}));
jest.mock('../services/pushNotificationService', () => ({
  PushNotificationService: { registerForPushNotifications: jest.fn() },
}));
it('keeps a validated pending Driver mounted while background profile/KYC refresh resolves and drops a replaced-account reply', async () => {
  useAuthStore.getState().beginSignIn();
  const driver = {
    driverId: 'driver-a',
    kycStatus: 'submitted',
    dutyStatus: 'active',
  };
  useAuthStore.setState({
    driver: driver as never,
    session: {
      driverId: 'driver-a',
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    } as never,
    kycCase: { caseId: 'case-a' } as never,
    resolutionStatus: 'authenticated_kyc_pending',
    resolvedTargetRoute: '/(app)/kyc',
  });
  jest.mocked(authRepository.getCurrentSession).mockResolvedValue({
    success: true,
    data: useAuthStore.getState().session!,
  });
  let resolveProfile: (value: unknown) => void = () => {};
  jest.mocked(authRepository.getAuthenticatedDriver).mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveProfile = resolve as (value: unknown) => void;
      }),
  );
  jest
    .mocked(driverRepository.getKYCStatus)
    .mockResolvedValue({ success: true, data: { caseId: 'case-a' } as never });
  const pending = useAuthStore.getState().resolveSession({ background: true });
  await Promise.resolve();
  await Promise.resolve();
  expect(useAuthStore.getState().resolutionStatus).toBe(
    'authenticated_kyc_pending',
  );
  expect(useAuthStore.getState().driver).toBe(driver);
  useAuthStore.getState().beginSignIn();
  resolveProfile({ success: true, data: driver });
  await pending;
  expect(useAuthStore.getState().resolutionStatus).toBe('signed_out');
  expect(useAuthStore.getState().driver).toBeNull();
});

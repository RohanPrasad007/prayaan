import { signInJudgeDriver } from './judgeSignIn';
import { mobileApi } from './apiClient';
import { useAuthStore } from '@/src/stores/useAuthStore';
jest.mock('./apiClient', () => ({
  mobileApi: {
    clearCookie: jest.fn(),
    getSessionGeneration: () => 1,
    assertSessionGeneration: jest.fn(),
    post: jest.fn(),
  },
}));
jest.mock('./credentialStorage', () => ({
  isCredentialStorageAvailable: () => true,
  SECURE_STORAGE_UPDATE_MESSAGE: 'Update',
}));
jest.mock('@/src/stores/useAuthStore', () => ({
  useAuthStore: { getState: jest.fn() },
}));
const beginSignIn = jest.fn(),
  resolveSession = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  (useAuthStore.getState as jest.Mock).mockReturnValue({
    beginSignIn,
    resolveSession,
  });
  resolveSession.mockResolvedValue({
    status: 'authenticated_approved',
    targetRoute: '/(tabs)',
  });
});
it('binds the real judge session before resolving navigation', async () => {
  await expect(signInJudgeDriver('driver@judge.prayaan.invalid')).resolves.toBe(
    '/(tabs)',
  );
  expect(mobileApi.post).toHaveBeenNthCalledWith(
    1,
    '/api/auth/driver/judge-sign-in',
    { email: 'driver@judge.prayaan.invalid' },
  );
  expect(mobileApi.post).toHaveBeenNthCalledWith(
    2,
    '/api/v1/driver/session',
    {},
  );
  expect(resolveSession).toHaveBeenCalledTimes(1);
});
it('does not authenticate an ordinary email through demo login', async () => {
  await expect(signInJudgeDriver('ordinary@example.com')).rejects.toThrow(
    'designated',
  );
  expect(mobileApi.post).not.toHaveBeenCalled();
});
it('does not navigate when authoritative restoration fails', async () => {
  resolveSession.mockResolvedValue({
    status: 'error',
    error: { message: 'Cannot restore' },
  });
  await expect(
    signInJudgeDriver('driver@judge.prayaan.invalid'),
  ).rejects.toThrow('Cannot restore');
});

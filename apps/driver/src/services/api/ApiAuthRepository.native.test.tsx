import { ApiAuthRepository } from './ApiAuthRepository';
import { ApiError, mobileApi } from './apiClient';
jest.mock('./apiClient', () => ({
  ApiError: class extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
  mobileApi: {
    get: jest.fn(),
    post: jest.fn(),
    init: jest.fn(),
    getCookie: () => 'vt-driver.session_token=test',
    getToken: () => null,
    clearCookie: jest.fn(),
    acceptDriverIdentity: jest.fn(),
    invalidateDriverIdentity: jest.fn(),
    getSessionGeneration: jest.fn(() => 0),
    assertSessionGeneration: () => {},
  },
}));
jest.mock('./credentialStorage', () => ({
  isCredentialStorageAvailable: () => true,
}));
jest.mock('../pushNotificationService', () => ({
  PushNotificationService: { unregisterDevice: jest.fn() },
}));
const driverId = '11111111-1111-4111-8111-111111111111';
const identity = {
  app: 'driver',
  userId: 'user-a',
  state: 'READY',
  context: {
    driverId,
    driverName: 'Enrolled Driver',
    fleetName: 'Enrolled Fleet',
  },
};
const auth = {
  user: { id: 'user-a' },
  session: {
    id: 'server-session',
    userId: 'user-a',
    createdAt: '2026-12-01T00:00:00Z',
    expiresAt: '2099-01-01T00:00:00Z',
  },
};
beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(mobileApi.getSessionGeneration).mockReturnValue(0);
  jest
    .mocked(mobileApi.get)
    .mockImplementation(
      async (path) =>
        (path === '/api/auth/driver/get-session' ? auth : identity) as any,
    );
  jest
    .mocked(mobileApi.post)
    .mockImplementation(
      async (path) =>
        (path === '/api/v1/driver/session' ? { driverId } : {}) as any,
    );
});
it.each([
  ['SUBMITTED', true, 'submitted', false, false],
  ['APPROVED', true, 'approved', true, false],
  ['APPROVED', false, 'approved', false, false],
  ['SUBMITTED', false, 'submitted', false, false],
  ['SUBMITTED', undefined, 'submitted', false, false],
  ['SUBMITTED', 'true', 'submitted', false, false],
  ['REJECTED', true, 'rejected', false, false],
  ['PENDING', true, 'pending', false, false],
  ['DEMO', false, 'pending', false, true],
])(
  'uses server readiness for %s/%s and authoritative enrolled identity',
  async (kyc, ready, status, manual, demo) => {
    jest
      .mocked(mobileApi.get)
      .mockResolvedValueOnce(identity as any)
      .mockResolvedValueOnce({
        driver: {
          id: driverId,
          status: 'ACTIVE',
          kycStatus: kyc,
          manualReviewReady: ready,
          fullName: 'Untrusted display',
          dutyStatus: 'off_duty',
        },
      });
    const result = await new ApiAuthRepository().getAuthenticatedDriver();
    expect(result.success && result.data).toMatchObject({
      driverId,
      fullName: 'Enrolled Driver',
      fleetOwnerName: 'Enrolled Fleet',
      kycStatus: status,
      manualReviewReady: manual,
      kycDemo: demo,
    });
    expect(mobileApi.post).not.toHaveBeenCalled();
  },
);
it('uses scoped OTP endpoints and binds only an explicit login, with real session dates', async () => {
  const repo = new ApiAuthRepository();
  expect((await repo.requestOTP('DRIVER@example.test')).success).toBe(true);
  expect(mobileApi.post).toHaveBeenCalledWith(
    '/api/auth/driver/email-otp/send-verification-otp',
    { email: 'driver@example.test', type: 'sign-in' },
  );
  expect(
    await repo.verifyOTP('challenge', 'driver@example.test', '123456'),
  ).toMatchObject({
    success: true,
    data: {
      driverId,
      userId: 'user-a',
      sessionToken: 'server-session',
      issuedAt: auth.session.createdAt,
      expiresAt: auth.session.expiresAt,
      isSimulated: false,
    },
  });
  expect(mobileApi.post).toHaveBeenCalledWith(
    '/api/auth/driver/sign-in/email-otp',
    { email: 'driver@example.test', otp: '123456' },
  );
  expect(mobileApi.post).toHaveBeenCalledWith('/api/v1/driver/session', {});
  expect(mobileApi.acceptDriverIdentity).toHaveBeenCalledWith(driverId);
});
it.each(['INVITATION_REQUIRED', 'SUSPENDED', 'SESSION_BINDING_REQUIRED'])(
  'rejects %s on cold restore without taking over another session',
  async (state) => {
    jest
      .mocked(mobileApi.get)
      .mockResolvedValueOnce(auth)
      .mockResolvedValueOnce({ ...identity, state, context: null });
    expect(await new ApiAuthRepository().getCurrentSession()).toMatchObject({
      success: false,
      error: { code: `DRIVER_${state}`, retryable: false },
    });
    expect(mobileApi.post).not.toHaveBeenCalled();
    expect(mobileApi.acceptDriverIdentity).not.toHaveBeenCalled();
    expect(mobileApi.invalidateDriverIdentity).toHaveBeenCalledWith(0);
  },
);
it('never substitutes a fake Driver when binding returns no identity', async () => {
  jest.mocked(mobileApi.post).mockResolvedValue({});
  expect(
    await new ApiAuthRepository().verifyOTP(
      'challenge',
      'driver@example.test',
      '123456',
    ),
  ).toMatchObject({
    success: false,
    error: { code: 'DRIVER_IDENTITY_INVALID' },
  });
  expect(mobileApi.acceptDriverIdentity).not.toHaveBeenCalled();
});
it.each([
  { ...auth, user: { id: 'user-b' } },
  { ...auth, session: { ...auth.session, expiresAt: '2000-01-01T00:00:00Z' } },
  { ...auth, session: { ...auth.session, createdAt: 'invalid' } },
])('rejects a mismatched or invalid authoritative session', async (session) => {
  jest
    .mocked(mobileApi.get)
    .mockResolvedValueOnce(session)
    .mockResolvedValueOnce(identity);
  expect(await new ApiAuthRepository().getCurrentSession()).toMatchObject({
    success: false,
    error: { code: 'DRIVER_IDENTITY_INVALID' },
  });
});
it('rejects a dashboard from another Driver', async () => {
  jest
    .mocked(mobileApi.get)
    .mockResolvedValueOnce(identity)
    .mockResolvedValueOnce({
      driver: { id: '22222222-2222-4222-8222-222222222222', status: 'ACTIVE' },
    });
  expect(await new ApiAuthRepository().getAuthenticatedDriver()).toMatchObject({
    success: false,
    error: { code: 'DRIVER_IDENTITY_INVALID' },
  });
});
it('preserves credentials on network failure', async () => {
  jest.mocked(mobileApi.get).mockRejectedValue(new Error('Offline'));
  expect(await new ApiAuthRepository().getCurrentSession()).toMatchObject({
    success: false,
    error: { retryable: true, message: 'Offline' },
  });
  expect(mobileApi.clearCookie).not.toHaveBeenCalled();
  expect(mobileApi.invalidateDriverIdentity).toHaveBeenCalledWith(0);
});

it('keeps profile network failures retryable while revoking the local partition', async () => {
  jest.mocked(mobileApi.get).mockRejectedValue(new Error('Offline'));
  expect(await new ApiAuthRepository().getAuthenticatedDriver()).toMatchObject({
    success: false,
    error: { retryable: true, message: 'Offline' },
  });
  expect(mobileApi.invalidateDriverIdentity).toHaveBeenCalledWith(0);
  expect(mobileApi.clearCookie).not.toHaveBeenCalled();
});

it('does not revoke a replacement identity when an old profile request fails late', async () => {
  jest.mocked(mobileApi.get).mockImplementationOnce(async () => {
    jest.mocked(mobileApi.getSessionGeneration).mockReturnValue(1);
    throw new Error('Old request failed');
  });
  expect(await new ApiAuthRepository().getAuthenticatedDriver()).toMatchObject({
    success: false,
    error: { code: 'DRIVER_SESSION_CHANGED' },
  });
  expect(mobileApi.invalidateDriverIdentity).not.toHaveBeenCalled();
});
it('clears a rejected legacy or expired session for a fresh scoped login', async () => {
  jest
    .mocked(mobileApi.get)
    .mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Expired'));
  expect(await new ApiAuthRepository().getCurrentSession()).toEqual({
    success: true,
    data: null,
  });
  expect(mobileApi.clearCookie).toHaveBeenCalledTimes(1);
});
it('signs out only the Driver namespace', async () => {
  await new ApiAuthRepository().signOut();
  expect(mobileApi.post).toHaveBeenCalledWith('/api/auth/driver/sign-out', {});
  expect(mobileApi.clearCookie).toHaveBeenCalledTimes(1);
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localStore, STORAGE_KEYS } from '@/data';
import {
  readyFleetFixture,
  onboardingFleetFixture,
} from './fixtures/fleet-identity';
const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  get: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock('@/api/client/authClient', () => ({
  getFleetAuthClient: () => ({
    getSession: mocks.getSession,
    signOut: mocks.signOut,
  }),
}));
vi.mock('@/api/client/httpClient', () => ({ httpClient: { get: mocks.get } }));
async function makeRepository() {
  vi.resetModules();
  const { ApiAuthRepository } =
    await import('@/api/repositories/apiAuth.repository');
  return new ApiAuthRepository();
}
const first = '11111111-1111-4111-8111-111111111111',
  second = '22222222-2222-4222-8222-222222222222';
const me = {
  userId: 'user-1',
  email: 'owner@example.test',
  phoneNumber: null,
  businesses: [
    { id: second, kind: 'VENDOR', status: 'ACTIVE', capabilities: ['BUYER'] },
    {
      id: first,
      kind: 'FLEET_OWNER',
      status: 'ACTIVE',
      capabilities: ['FLEET_OPERATOR'],
    },
  ],
};
const session = (userId = 'user-1') => ({
  data: {
    user: { id: userId, email: 'owner@example.test' },
    session: { expiresAt: '2030-12-10T00:00:00.000Z' },
  },
  error: null,
});
const ready = () => readyFleetFixture('user-1', first, 'Verified Fleet');
describe('Fleet server session and authoritative workspace resolution', () => {
  it('removes private snapshots/preferences/drafts immediately and blocks restore/login while logout is pending', async () => {
    const repo = await makeRepository();
    localStore.set(STORAGE_KEYS.AUTH_SESSION, {
      userId: 'user-1',
      active: true,
    });
    localStore.set(STORAGE_KEYS.OWNER_PROFILE, { private: 'old' });
    localStorage.setItem('vt:fleet:workspace:user-1', first);
    sessionStorage.setItem('fleet-navigation:/profile', 'private-draft');
    localStorage.setItem('vendor:cart', 'keep');
    let finish!: (value: unknown) => void;
    mocks.signOut.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const logout = repo.signOut();
    expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
    expect(localStore.get(STORAGE_KEYS.OWNER_PROFILE, null)).toBeNull();
    expect(localStorage.getItem('vt:fleet:workspace:user-1')).toBeNull();
    expect(sessionStorage.getItem('fleet-navigation:/profile')).toBeNull();
    expect(localStorage.getItem('vendor:cart')).toBe('keep');
    await expect(repo.resolveServerSession()).rejects.toThrow(
      'sign-out is still in progress',
    );
    await expect(repo.verifyOtp('654321', 'new@example.test')).rejects.toThrow(
      'sign-out is still in progress',
    );
    finish({ error: { message: 'Revocation unavailable' } });
    await expect(logout).rejects.toThrow('Revocation unavailable');
    expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
    expect(mocks.getSession).not.toHaveBeenCalled();
  });
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    localStore.remove(STORAGE_KEYS.AUTH_SESSION);
  });
  it('preserves only pending OTP hints across repeated unauthenticated restores, then clears them on explicit logout', async () => {
    const repo = await makeRepository();
    localStore.set(STORAGE_KEYS.AUTH_SESSION, {
      userId: 'old-user',
      active: true,
    });
    localStore.set(STORAGE_KEYS.OWNER_PROFILE, { private: 'old profile' });
    localStorage.setItem('fleet_login_email', 'owner@example.test');
    localStore.set(STORAGE_KEYS.AUTH_PHONE, 'owner@example.test');
    sessionStorage.setItem(
      'fleet-navigation:/verify-otp',
      JSON.stringify({
        email: 'owner@example.test',
        private: 'must disappear',
      }),
    );
    sessionStorage.setItem('fleet-navigation:/profile', 'private draft');
    mocks.getSession.mockResolvedValue({ data: null, error: null });
    for (let attempt = 0; attempt < 3; attempt++) {
      expect((await repo.resolveServerSession()).isValid).toBe(false);
      expect(repo.getSavedEmail()).toBe('owner@example.test');
      expect(localStore.get(STORAGE_KEYS.AUTH_PHONE, null)).toBe(
        'owner@example.test',
      );
      expect(
        JSON.parse(sessionStorage.getItem('fleet-navigation:/verify-otp')!),
      ).toEqual({ email: 'owner@example.test' });
      expect(sessionStorage.getItem('fleet-navigation:/profile')).toBeNull();
      expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
      expect(localStore.get(STORAGE_KEYS.OWNER_PROFILE, null)).toBeNull();
    }
    mocks.signOut.mockResolvedValue({ error: null });
    await repo.signOut();
    expect(repo.getSavedEmail()).toBeNull();
    expect(sessionStorage.getItem('fleet-navigation:/verify-otp')).toBeNull();
  });

  it.each(['navigation', 'saved-email', 'fallback'])(
    'preserves a pending %s hint without preserving private drafts',
    async (source) => {
      const repo = await makeRepository();
      if (source === 'navigation')
        sessionStorage.setItem(
          'fleet-navigation:/verify-otp',
          JSON.stringify({ email: 'owner@example.test' }),
        );
      if (source === 'saved-email')
        localStorage.setItem('fleet_login_email', 'owner@example.test');
      if (source === 'fallback')
        localStore.set(STORAGE_KEYS.AUTH_PHONE, 'owner@example.test');
      sessionStorage.setItem(
        'fleet-navigation:/assignments',
        JSON.stringify({ private: true }),
      );
      mocks.getSession.mockResolvedValue({ data: null, error: null });
      await repo.resolveServerSession();
      expect(repo.getSavedEmail()).toBe('owner@example.test');
      expect(
        sessionStorage.getItem('fleet-navigation:/assignments'),
      ).toBeNull();
    },
  );
  it('does not preserve malformed OTP drafts or invent a pending email', async () => {
    const repo = await makeRepository();
    sessionStorage.setItem('fleet-navigation:/verify-otp', '{broken');
    localStore.set(STORAGE_KEYS.OWNER_PROFILE, { private: true });
    mocks.getSession.mockResolvedValue({ data: null, error: null });
    await repo.resolveServerSession();
    expect(repo.getSavedEmail()).toBeNull();
    expect(sessionStorage.getItem('fleet-navigation:/verify-otp')).toBeNull();
    expect(localStore.get(STORAGE_KEYS.OWNER_PROFILE, null)).toBeNull();
  });

  it('preserves request generation, private snapshots and navigation drafts on unchanged background identity', async () => {
    const repo = await makeRepository();
    const { fleetSessionGeneration } =
      await import('@/api/client/sessionBoundary');
    mocks.getSession.mockResolvedValue(session());
    mocks.get.mockImplementation(async (path) =>
      path === '/api/v1/me' ? me : ready(),
    );
    await repo.resolveServerSession();
    localStore.set(STORAGE_KEYS.OWNER_PROFILE, { private: 'keep' });
    sessionStorage.setItem('fleet-navigation:/vehicles/add', 'unsaved draft');
    const generation = fleetSessionGeneration();
    let finish!: (value: unknown) => void;
    mocks.getSession.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const pending = repo.resolveServerSession(undefined, { background: true });
    expect(repo.isAuthenticated()).toBe(true);
    expect(fleetSessionGeneration()).toBe(generation);
    finish(session());
    await pending;
    expect(fleetSessionGeneration()).toBe(generation);
    expect(localStore.get(STORAGE_KEYS.OWNER_PROFILE, null)).toEqual({
      private: 'keep',
    });
    expect(sessionStorage.getItem('fleet-navigation:/vehicles/add')).toBe(
      'unsaved draft',
    );
  });
  it('retires requests and clears old drafts on a background workspace change', async () => {
    const repo = await makeRepository();
    const { fleetSessionGeneration } =
      await import('@/api/client/sessionBoundary');
    mocks.getSession.mockResolvedValue(session());
    mocks.get.mockImplementation(async (path) =>
      path === '/api/v1/me' ? me : ready(),
    );
    await repo.resolveServerSession();
    const generation = fleetSessionGeneration();
    localStore.set(STORAGE_KEYS.OWNER_PROFILE, { private: 'old workspace' });
    sessionStorage.setItem('fleet-navigation:/vehicles/add', 'old workspace');
    mocks.get.mockImplementation(async (path) =>
      path === '/api/v1/me'
        ? me
        : readyFleetFixture('user-1', second, 'Other Fleet'),
    );
    await repo.resolveServerSession(undefined, { background: true });
    expect(fleetSessionGeneration()).toBeGreaterThan(generation);
    expect(sessionStorage.getItem('fleet-navigation:/vehicles/add')).toBeNull();
    expect(localStore.get(STORAGE_KEYS.OWNER_PROFILE, null)).toBeNull();
  });
  it('invalidates verified state after background network failure, without accepting cached authority', async () => {
    const repo = await makeRepository();
    mocks.getSession.mockResolvedValue(session());
    mocks.get.mockImplementation(async (path) =>
      path === '/api/v1/me' ? me : ready(),
    );
    await repo.resolveServerSession();
    localStore.set(STORAGE_KEYS.OWNER_PROFILE, { private: 'old' });
    mocks.getSession.mockRejectedValueOnce(new Error('offline'));
    await expect(
      repo.resolveServerSession(undefined, { background: true }),
    ).rejects.toThrow('offline');
    expect(repo.isAuthenticated()).toBe(false);
    expect(localStore.get(STORAGE_KEYS.OWNER_PROFILE, null)).toBeNull();
  });
  it.each(['2020-01-01T00:00:00Z', 'invalid'])(
    'rejects an expired or malformed server expiry %s',
    async (expiresAt) => {
      const repo = await makeRepository();
      mocks.getSession.mockResolvedValue({
        ...session(),
        data: { ...session().data, session: { expiresAt } },
      });
      await expect(
        repo.resolveServerSession(undefined, { background: true }),
      ).resolves.toMatchObject({ isValid: false, session: null });
      expect(mocks.get).not.toHaveBeenCalled();
    },
  );
  it('expires a local snapshot when Better Auth has no session', async () => {
    localStore.set(STORAGE_KEYS.AUTH_SESSION, {
      active: true,
      token: 'old-token',
    });
    mocks.getSession.mockResolvedValue({ data: null, error: null });
    const repo = await makeRepository();
    await expect(repo.resolveServerSession()).resolves.toMatchObject({
      isValid: false,
      isExpired: true,
      session: null,
    });
    expect(mocks.get).not.toHaveBeenCalled();
    expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
  });
  it('rejects a person response that differs from the authenticated session before resolving workspace', async () => {
    mocks.getSession.mockResolvedValue(session('other-user'));
    mocks.get.mockResolvedValue(me);
    const repo = await makeRepository();
    await expect(repo.resolveServerSession()).resolves.toMatchObject({
      isValid: false,
      error: 'Session actor mismatch',
    });
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
  it('does not accept a cached session after a server read failure', async () => {
    localStore.set(STORAGE_KEYS.AUTH_SESSION, {
      active: true,
      token: 'old-token',
    });
    mocks.getSession.mockResolvedValue({
      data: null,
      error: { message: 'Session service unavailable' },
    });
    await expect(
      (await makeRepository()).resolveServerSession(),
    ).rejects.toThrow('Session service unavailable');
  });
  it('uses a server-validated per-actor preference, never the first Vendor or Fleet membership', async () => {
    localStorage.setItem('vt:fleet:workspace:user-1', first);
    localStorage.setItem('fleet_owner_business_id', second);
    localStorage.setItem('fleet_auth_token', 'legacy-token');
    mocks.getSession.mockResolvedValue(session());
    mocks.get.mockImplementation(async (path) =>
      path === '/api/v1/me' ? me : ready(),
    );
    const result = await (await makeRepository()).resolveServerSession();
    expect(result).toMatchObject({
      isValid: true,
      session: {
        userId: 'user-1',
        fleetContext: {
          state: 'READY',
          context: { businessId: first, businessName: 'Verified Fleet' },
        },
      },
    });
    expect(mocks.get).toHaveBeenCalledWith('/api/v1/app-context/fleet', {
      params: { preferredBusinessId: first },
      cache: 'no-store',
    });
    expect(localStorage.getItem('fleet_auth_token')).toBeNull();
    expect(localStorage.getItem('fleet_owner_business_id')).toBe(first);
  });
  it('retains an explicit ambiguous outcome instead of selecting an array entry or stale unscoped hint', async () => {
    localStorage.setItem('fleet_owner_business_id', second);
    const projection = {
      ...ready(),
      state: 'AMBIGUOUS',
      context: null,
      choices: [
        ready().context,
        {
          ...ready().context,
          businessId: second,
          businessName: 'Second Fleet',
        },
      ],
    };
    mocks.getSession.mockResolvedValue(session());
    mocks.get.mockImplementation(async (path) =>
      path === '/api/v1/me' ? me : projection,
    );
    const result = await (await makeRepository()).resolveServerSession();
    expect(result.session?.fleetContext?.state).toBe('AMBIGUOUS');
    expect(localStorage.getItem('fleet_owner_business_id')).toBeNull();
    expect(mocks.get).toHaveBeenCalledWith('/api/v1/app-context/fleet', {
      params: { preferredBusinessId: undefined },
      cache: 'no-store',
    });
  });
  it.each(['ACCESS_DENIED', 'ONBOARDING_REQUIRED'])(
    'keeps the server zero-context state %s without creating a business',
    async (state) => {
      mocks.getSession.mockResolvedValue(session());
      mocks.get.mockImplementation(async (path) =>
        path === '/api/v1/me'
          ? me
          : { ...onboardingFleetFixture('user-1'), state },
      );
      const result = await (await makeRepository()).resolveServerSession();
      expect(result.isValid).toBe(true);
      expect(result.session?.fleetContext).toMatchObject({
        state,
        context: null,
      });
      expect(localStorage.getItem('fleet_owner_business_id')).toBeNull();
    },
  );
  it('rejects malformed, wrong-app or wrong-actor workspace data and propagates resolver outages', async () => {
    mocks.getSession.mockResolvedValue(session());
    mocks.get.mockImplementation(async (path) =>
      path === '/api/v1/me' ? me : { ...ready(), userId: 'other' },
    );
    const repo = await makeRepository();
    await expect(repo.resolveServerSession()).rejects.toThrow('Fleet identity');
    mocks.get.mockImplementation(async (path) => {
      if (path === '/api/v1/me') return me;
      throw new Error('Resolver unavailable');
    });
    await expect(repo.resolveServerSession()).rejects.toThrow(
      'Resolver unavailable',
    );
  });
  it('never lets an old mismatched person read clear a newer resolved account', async () => {
    let release!: (value: unknown) => void;
    const oldMe = new Promise((resolve) => {
      release = resolve;
    });
    let calls = 0;
    mocks.getSession
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(session('user-2'));
    mocks.get.mockImplementation(async (path) => {
      if (path === '/api/v1/me')
        return ++calls === 1 ? oldMe : { ...me, userId: 'user-2' };
      return readyFleetFixture('user-2', second, 'New Fleet');
    });
    const repo = await makeRepository();
    const old = repo.resolveServerSession();
    const rejected = expect(old).rejects.toThrow('Fleet account changed');
    await vi.waitFor(() =>
      expect(mocks.get).toHaveBeenCalledWith('/api/v1/me'),
    );
    expect((await repo.resolveServerSession()).session?.userId).toBe('user-2');
    release({ ...me, userId: 'mismatched-late' });
    await rejected;
    expect(localStore.get<any>(STORAGE_KEYS.AUTH_SESSION, null)?.userId).toBe(
      'user-2',
    );
  });
});

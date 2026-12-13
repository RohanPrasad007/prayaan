import { localStore, STORAGE_KEYS } from '@/data';
import { readyFleetFixture } from './fixtures/fleet-identity';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';

const repository = new ApiOwnerRepository();
const businessId = '550e8400-e29b-41d4-a716-446655440000';

beforeEach(() => {
  localStore.set(STORAGE_KEYS.AUTH_SESSION, {
    userId: 'user-1',
    user: { userId: 'user-1' },
    email: 'owner@example.test',
    phone: '',
    active: true,
    token: 'session-cookie',
    signedInAt: new Date().toISOString(),
    fleetContext: readyFleetFixture('user-1'),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  localStore.remove(STORAGE_KEYS.AUTH_SESSION);
});

describe('connected fleet owner profile', () => {
  it('requires the matching business API response and propagates failures', async () => {
    vi.spyOn(repository, 'getActiveBusinessId').mockReturnValue(businessId);
    const get = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValueOnce({
        id: businessId,
        name: 'Actual Fleet',
        kind: 'FLEET_OWNER',
        status: 'ACTIVE',
      })
      .mockRejectedValueOnce(new Error('backend unavailable'));

    await expect(repository.getBusiness()).resolves.toMatchObject({
      id: businessId,
      name: 'Actual Fleet',
    });
    await expect(repository.getBusiness()).rejects.toThrow(
      'backend unavailable',
    );
    expect(get).toHaveBeenCalledWith(`/api/v1/businesses/${businessId}`);
  });

  it('does not claim a business edit when the API has no edit route', async () => {
    const patch = vi.spyOn(httpClient, 'patch');
    await expect(
      repository.updateBusiness({ name: 'New Fleet' }),
    ).rejects.toThrow('unavailable in connected mode');
    expect(patch).not.toHaveBeenCalled();
  });

  it('uses the authenticated profile and returns only a confirmed display name change', async () => {
    const get = vi.spyOn(httpClient, 'get').mockResolvedValue({
      userId: 'user-1',
      email: 'owner@example.test',
      profile: { display_name: 'Updated Owner', status: 'ACTIVE' },
    });
    const patch = vi
      .spyOn(httpClient, 'patch')
      .mockResolvedValue({ display_name: 'Updated Owner' });

    await expect(
      repository.updateProfile({ displayName: ' Updated Owner ' }),
    ).resolves.toMatchObject({
      authUserId: 'user-1',
      displayName: 'Updated Owner',
      email: 'owner@example.test',
    });
    expect(patch).toHaveBeenCalledWith('/api/v1/me/profile', {
      displayName: 'Updated Owner',
    });
    expect(get).toHaveBeenCalledWith('/api/v1/me');
    await expect(
      repository.updateProfile({ email: 'new@example.test' }),
    ).rejects.toThrow('Only the display name');
  });

  it('does not replace a metrics outage with a zero dashboard', async () => {
    vi.spyOn(repository, 'getActiveBusinessId').mockReturnValue(businessId);
    vi.spyOn(httpClient, 'get').mockRejectedValue(
      new Error('metrics unavailable'),
    );
    await expect(repository.getFleetMetrics()).rejects.toThrow(
      'metrics unavailable',
    );
  });
});

it('rejects an old profile response after an actor change, even in the same Fleet business', async () => {
  let release!: (value: unknown) => void;
  vi.spyOn(httpClient, 'get').mockReturnValue(
    new Promise((resolve) => {
      release = resolve;
    }) as any,
  );
  const pending = repository.getProfile();
  const rejected = expect(pending).rejects.toThrow('Fleet account changed');
  localStore.set(STORAGE_KEYS.AUTH_SESSION, {
    userId: 'user-2',
    user: { userId: 'user-2' },
    email: 'other@example.test',
    active: true,
    token: 'session-cookie',
    signedInAt: new Date().toISOString(),
    fleetContext: readyFleetFixture('user-2'),
  });
  release({ userId: 'user-1', profile: { display_name: 'Old private name' } });
  await rejected;
});

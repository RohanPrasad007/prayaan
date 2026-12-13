import { beforeEach, expect, it, vi } from 'vitest';
import { subscribeToOfferChanges } from './offer-realtime';

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  createClient: vi.fn(),
  removeChannel: vi.fn(),
  on: vi.fn(),
  subscribe: vi.fn(),
  setAuth: vi.fn(),
  channel: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({ vtFetch: mocks.fetch }));
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }));

const id = '550e8400-e29b-41d4-a716-446655440003';
const grant = {
  topic: `offer:${id}`,
  token: 'short-lived-token',
  expiresInSeconds: 300,
  supabaseUrl: 'https://example.supabase.co',
  publishableKey: 'public-key',
  private: true,
  event: 'changed',
};

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.fetch.mockResolvedValue({ data: grant });
  mocks.on.mockReturnValue({ subscribe: mocks.subscribe });
  mocks.createClient.mockReturnValue({
    realtime: { setAuth: mocks.setAuth },
    channel: mocks.channel.mockReturnValue({ on: mocks.on }),
    removeChannel: mocks.removeChannel,
  });
});

it('subscribes privately, refetches on a signal, refreshes the short-lived token, and cleans up', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
  const changed = vi.fn();
  const connected = vi.fn();
  const stop = await subscribeToOfferChanges(id, changed, connected);
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/realtime/token', {
    params: { topic: grant.topic },
    cache: 'no-store',
  });
  const options = mocks.createClient.mock.calls[0][2];
  expect(options.auth.persistSession).toBe(false);
  expect(mocks.setAuth).toHaveBeenCalledWith(grant.token);
  expect(mocks.setAuth.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.channel.mock.invocationCallOrder[0],
  );
  expect(await options.accessToken()).toBe(grant.token);
  expect(mocks.fetch).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(241_000);
  mocks.fetch.mockResolvedValueOnce({
    data: { ...grant, token: 'refreshed-token' },
  });
  expect(await options.accessToken()).toBe('refreshed-token');
  expect(mocks.fetch).toHaveBeenCalledTimes(2);
  expect(mocks.on).toHaveBeenCalledWith(
    'broadcast',
    { event: 'changed' },
    changed,
  );
  expect(mocks.subscribe).toHaveBeenCalledTimes(1);
  mocks.subscribe.mock.calls[0][0]('SUBSCRIBED');
  expect(connected).toHaveBeenLastCalledWith(true);
  changed();
  expect(changed).toHaveBeenCalledTimes(1);
  stop();
  expect(connected).toHaveBeenLastCalledWith(false);
  expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
  clock.mockRestore();
});

it('rejects a mismatched grant before opening a channel', async () => {
  mocks.fetch.mockResolvedValue({ data: { ...grant, topic: 'offer:other' } });
  await expect(subscribeToOfferChanges(id, vi.fn(), vi.fn())).rejects.toThrow(
    'Unexpected Realtime grant',
  );
  expect(mocks.createClient).not.toHaveBeenCalled();
});

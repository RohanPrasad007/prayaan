import { beforeEach, expect, it, vi } from 'vitest';
import { httpClient } from './client/httpClient';
import {
  loadFleetContext,
  parseFleetContext,
  rememberedFleet,
  saveFleetPreference,
} from './fleet-context';
const id = '11111111-1111-4111-8111-111111111111';
const second = '22222222-2222-4222-8222-222222222222';
const context = {
  businessId: id,
  businessName: 'Authorized Fleet',
  capabilities: ['FLEET_OPERATOR'],
};
const ready = {
  app: 'fleet',
  userId: 'actor',
  displayName: 'Operator',
  state: 'READY',
  context,
  choices: [],
};
beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it('accepts only the Fleet projection, not membership array order or role/kind guesses', () => {
  expect(parseFleetContext(ready, 'actor').context?.businessName).toBe(
    'Authorized Fleet',
  );
  for (const change of [
    { app: 'vendor' },
    { userId: 'other' },
    { context: { ...context, capabilities: [] } },
    { context: { ...context, businessId: 'legacy-id' } },
    { state: 'READY', context: null },
    { state: 'ACCESS_DENIED' },
    { choices: [context] },
  ])
    expect(() => parseFleetContext({ ...ready, ...change }, 'actor')).toThrow(
      'Fleet identity',
    );
});
it('validates explicit zero, denied and ambiguous states rather than picking the first business', () => {
  for (const state of ['ACCESS_DENIED', 'ONBOARDING_REQUIRED'])
    expect(
      parseFleetContext({ ...ready, state, context: null }, 'actor').context,
    ).toBeNull();
  const ambiguous = {
    ...ready,
    state: 'AMBIGUOUS',
    context: null,
    choices: [context, { ...context, businessId: second }],
  };
  expect(parseFleetContext(ambiguous, 'actor').state).toBe('AMBIGUOUS');
  expect(() =>
    parseFleetContext({ ...ambiguous, choices: [context, context] }, 'actor'),
  ).toThrow();
});
it('stores only per-actor hints and sends them to the server for revalidation', async () => {
  localStorage.setItem('fleet_owner_business_id', second);
  saveFleetPreference('actor', id);
  expect(rememberedFleet('other')).toBeUndefined();
  const get = vi.spyOn(httpClient, 'get').mockResolvedValue(ready);
  await expect(loadFleetContext('actor')).resolves.toMatchObject({
    context: { businessId: id },
  });
  expect(get).toHaveBeenCalledWith('/api/v1/app-context/fleet', {
    params: { preferredBusinessId: id },
    cache: 'no-store',
  });
  saveFleetPreference('actor', null);
  expect(rememberedFleet('actor')).toBeUndefined();
});
it('propagates an outage without manufacturing onboarding or a local identity', async () => {
  vi.spyOn(httpClient, 'get').mockRejectedValue(
    new Error('Resolver unavailable'),
  );
  await expect(loadFleetContext('actor')).rejects.toThrow(
    'Resolver unavailable',
  );
});

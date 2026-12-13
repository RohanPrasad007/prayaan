import type { FleetContext } from '@/api/fleet-context';
export const fixtureFleetId = '550e8400-e29b-41d4-a716-446655440000';
// Explicit authoritative-response fixtures. Never infer authorization from the
// legacy membership array or a stored preferred ID in a test helper.
export function readyFleetFixture(
  userId = 'user-001',
  businessId = fixtureFleetId,
  businessName = 'Controlled Fleet',
): FleetContext {
  return {
    app: 'fleet',
    userId,
    displayName: 'Controlled operator',
    state: 'READY',
    context: { businessId, businessName, capabilities: ['FLEET_OPERATOR'] },
    choices: [],
  };
}
export function onboardingFleetFixture(userId = 'user-001'): FleetContext {
  return {
    app: 'fleet',
    userId,
    displayName: 'Controlled operator',
    state: 'ONBOARDING_REQUIRED',
    context: null,
    choices: [],
  };
}

const trip = '550e8400-e29b-41d4-a716-446655440004';
export function issuedPickupFixture(
  tripId = trip,
  challengeId = '550e8400-e29b-41d4-a716-446655440005',
  code = '654321',
) {
  const now = Date.now();
  return {
    tripId,
    challengeId,
    code,
    expiresInSeconds: 300,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 300000).toISOString(),
    reissueAt: new Date(now + 60000).toISOString(),
    serverNow: new Date(now).toISOString(),
  };
}
export function pickupReadinessFixture(
  consignmentId: string,
  overrides: Record<string, unknown> = {},
  issued?: ReturnType<typeof issuedPickupFixture>,
) {
  const data = {
    consignmentId,
    consignmentStatus: 'ASSIGNED',
    cargoReady: true,
    quoteState: 'ACCEPTED',
    assignmentReady: true,
    tripId: trip,
    canIssueCode: true,
    blocker: null as unknown,
    serverNow: new Date().toISOString(),
    codeState: 'NONE',
    challengeId: null as string | null,
    codeExpiresAt: null as string | null,
    reissueAt: null as string | null,
    retryAfterSeconds: 0,
    ...overrides,
  };
  if (issued) {
    data.tripId = issued.tripId;
    data.challengeId = issued.challengeId;
    data.codeExpiresAt = issued.expiresAt;
    data.reissueAt = issued.reissueAt;
    data.codeState =
      Date.parse(issued.expiresAt) > Date.now() ? 'ACTIVE' : 'EXPIRED';
    data.retryAfterSeconds = Math.max(
      0,
      Math.ceil((Date.parse(issued.reissueAt) - Date.now()) / 1000),
    );
    if (data.retryAfterSeconds) {
      data.canIssueCode = false;
      data.blocker = {
        code: 'PICKUP_CODE_RATE_LIMIT',
        responsibleRole: 'SELLER',
        action: 'Wait until the displayed reissue time',
      };
    }
  }
  return data;
}

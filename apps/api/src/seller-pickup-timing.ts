type Challenge = {
  id: string;
  trip_id: string;
  created_at: Date | string;
  expires_at: Date | string;
  revoked_at: Date | string | null;
  consumed_at: Date | string | null;
  verified_by_driver_id: string | null;
};
/** Non-secret metadata only. A consumed code for a replaced Driver is retired. */
export function sellerPickupTiming(
  challenge: Challenge | undefined,
  tripId: string | null,
  driverId: string | null,
  now = Date.now(),
) {
  const reissueAt = challenge
    ? new Date(new Date(challenge.created_at).getTime() + 60_000).toISOString()
    : null;
  const codeState = !challenge
    ? 'NONE'
    : challenge.trip_id !== tripId ||
        challenge.revoked_at ||
        (challenge.consumed_at && challenge.verified_by_driver_id !== driverId)
      ? 'REVOKED'
      : challenge.consumed_at
        ? 'VERIFIED'
        : new Date(challenge.expires_at).getTime() <= now
          ? 'EXPIRED'
          : 'ACTIVE';
  return {
    serverNow: new Date(now).toISOString(),
    codeState,
    challengeId: challenge?.trip_id === tripId ? challenge.id : null,
    codeExpiresAt:
      codeState === 'ACTIVE'
        ? new Date(challenge!.expires_at).toISOString()
        : null,
    reissueAt,
    retryAfterSeconds: reissueAt
      ? Math.max(0, Math.ceil((Date.parse(reissueAt) - now) / 1000))
      : 0,
  };
}

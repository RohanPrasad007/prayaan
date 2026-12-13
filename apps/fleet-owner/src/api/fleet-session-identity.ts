import type { AuthSession } from '@/repositories/auth.repository';

/** Authorization scope, excluding names and refresh timestamps. */
export function fleetIdentityKey(session: AuthSession | null): string {
  if (!session) return 'anonymous';
  const context = session.fleetContext;
  return JSON.stringify([
    session.userId,
    session.active,
    context?.userId,
    context?.state,
    context?.context?.businessId,
    [...(context?.context?.capabilities ?? [])].sort(),
    (context?.choices ?? [])
      .map((choice) => [choice.businessId, [...choice.capabilities].sort()])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ]);
}

import { z } from 'zod';
import { httpClient } from './client/httpClient';

const business = z.object({
  businessId: z.uuid(),
  businessName: z.string().trim().min(1),
  capabilities: z.array(z.literal('FLEET_OPERATOR')).min(1),
});
const projection = z
  .object({
    app: z.literal('fleet'),
    userId: z.string().min(1),
    displayName: z.string().nullable(),
    state: z.enum([
      'READY',
      'AMBIGUOUS',
      'ACCESS_DENIED',
      'ONBOARDING_REQUIRED',
    ]),
    context: business.nullable(),
    choices: z.array(business),
  })
  .superRefine((value, ctx) => {
    if (
      value.state === 'READY'
        ? !value.context || value.choices.length !== 0
        : value.context !== null
    )
      ctx.addIssue({ code: 'custom', message: 'Contradictory Fleet context' });
    if (
      value.state === 'AMBIGUOUS'
        ? value.choices.length < 2 ||
          new Set(value.choices.map((x) => x.businessId)).size !==
            value.choices.length
        : value.choices.length !== 0
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid Fleet choice set' });
  });
export type FleetContext = z.infer<typeof projection>;
export function parseFleetContext(
  value: unknown,
  userId: string,
): FleetContext {
  const result = projection.safeParse(value);
  if (!result.success || result.data.userId !== userId)
    throw new Error(
      'Fleet identity response does not match the authenticated account. Retry resolution.',
    );
  return result.data;
}
const preferenceKey = (userId: string) =>
  `vt:fleet:workspace:${encodeURIComponent(userId)}`;
export function rememberedFleet(userId: string): string | undefined {
  try {
    const value = localStorage.getItem(preferenceKey(userId));
    return z.uuid().safeParse(value).success ? value! : undefined;
  } catch {
    return undefined;
  }
}
export function saveFleetPreference(userId: string, id: string | null) {
  try {
    if (id) localStorage.setItem(preferenceKey(userId), id);
    else localStorage.removeItem(preferenceKey(userId));
  } catch {
    /* Preference is optional, never authority. */
  }
}
export async function loadFleetContext(
  userId: string,
  preferredBusinessId?: string,
): Promise<FleetContext> {
  const hint = preferredBusinessId ?? rememberedFleet(userId);
  if (hint && !z.uuid().safeParse(hint).success)
    throw new Error(
      'Invalid Fleet selection. Choose a current authorized workspace.',
    );
  const data = await httpClient.get<unknown>('/api/v1/app-context/fleet', {
    params: { preferredBusinessId: hint },
    cache: 'no-store',
  });
  return parseFleetContext(data, userId);
}

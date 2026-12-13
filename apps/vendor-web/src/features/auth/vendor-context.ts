import { z } from 'zod';
import { vtFetch } from '@/lib/api-client';

const business = z
  .object({
    businessId: z.uuid(),
    businessName: z.string().trim().min(1),
    capabilities: z
      .array(z.enum(['BUYER', 'SELLER']))
      .min(1)
      .max(2),
  })
  .refine(
    (value) => new Set(value.capabilities).size === value.capabilities.length,
  );
const projection = z
  .object({
    app: z.literal('vendor'),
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
      ctx.addIssue({ code: 'custom', message: 'Contradictory Vendor context' });
    if (
      value.state === 'AMBIGUOUS'
        ? value.choices.length < 2 ||
          new Set(value.choices.map((choice) => choice.businessId)).size !==
            value.choices.length
        : value.choices.length !== 0
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid Vendor choice set' });
  });
export type VendorContext = z.infer<typeof projection>;
export function parseVendorContext(
  value: unknown,
  userId: string,
): VendorContext {
  const parsed = projection.safeParse(value);
  if (!parsed.success || parsed.data.userId !== userId)
    throw Error(
      'Vendor context does not match the authenticated account. Retry resolution.',
    );
  return parsed.data;
}
const preferenceKey = (userId: string) =>
  `vt:vendor:workspace:${encodeURIComponent(userId)}`;
export function rememberedVendor(userId: string): string | undefined {
  try {
    const value = localStorage.getItem(preferenceKey(userId));
    return z.uuid().safeParse(value).success ? value! : undefined;
  } catch {
    return undefined;
  }
}
export function saveVendorPreference(userId: string, id: string | null): void {
  try {
    if (id) localStorage.setItem(preferenceKey(userId), id);
    else localStorage.removeItem(preferenceKey(userId));
  } catch {
    /* Optional preference, never authority. */
  }
}
export async function loadVendorContext(
  userId: string,
  preferredBusinessId?: string,
): Promise<VendorContext> {
  const hint = preferredBusinessId ?? rememberedVendor(userId);
  if (hint && !z.uuid().safeParse(hint).success)
    throw Error('Choose a current authorized Vendor workspace.');
  const result = await vtFetch<unknown>('/api/v1/app-context/vendor', {
    params: { preferredBusinessId: hint },
    cache: 'no-store',
  });
  return parseVendorContext(result.data, userId);
}

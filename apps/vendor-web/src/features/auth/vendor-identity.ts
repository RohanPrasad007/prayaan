import type { MeResponse } from '@/services/api/auth-api.service';
import type { VendorContext } from './vendor-context';

/** Authorization only: display edits and server timestamps must not retire work. */
export function vendorIdentityKey(
  me: MeResponse,
  context: VendorContext,
): string {
  return JSON.stringify([
    me.userId,
    me.profile?.status,
    context.state,
    context.context?.businessId,
    [...(context.context?.capabilities ?? [])].sort(),
    context.choices
      .map((choice) => [choice.businessId, [...choice.capabilities].sort()])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    me.businesses
      .filter((business) => business.kind === 'VENDOR')
      .map((business) => [
        business.id,
        business.status,
        business.role,
        [...business.capabilities].sort(),
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ]);
}

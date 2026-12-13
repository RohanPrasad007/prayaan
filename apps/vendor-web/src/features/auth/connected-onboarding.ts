import { vtFetch } from '@/lib/api-client';
import {
  assertVendorSession,
  vendorSessionGeneration,
} from '@/lib/session-boundary';
import {
  contactFields,
  normalizeOnboardingPhone,
  contactInput,
  contactService,
} from '@/features/contacts/service';
import {
  authApiService,
  type BusinessMembership,
  type MeResponse,
} from '@/services/api/auth-api.service';

export interface ConnectedOnboardingInput {
  phone: string;
  contactPerson: string;
  businessName: string;
}

function activeVendor(business: BusinessMembership): boolean {
  return (
    business.kind === 'VENDOR' &&
    business.status === 'ACTIVE' &&
    business.capabilities.some(
      (capability) => capability === 'BUYER' || capability === 'SELLER',
    )
  );
}

export async function completeConnectedOnboarding(
  input: ConnectedOnboardingInput,
): Promise<{
  businessId: string;
  me: MeResponse;
}> {
  const phone = normalizeOnboardingPhone(input.phone ?? '');
  if (!phone)
    throw Error(
      'Enter a valid 10-digit Indian mobile number before creating or resuming this business.',
    );
  // Validate before any identity/business write, including callers outside the form.
  const validated = { ...input, phone };
  contactFields.parse({
    contactName: input.contactPerson,
    contactPhone: phone,
  });
  const generation = vendorSessionGeneration();
  const before = await authApiService.getMe();
  assertVendorSession(generation);
  if (!before)
    throw new Error(
      'Your session expired. Sign in again before creating a business.',
    );
  const context = before.vendorContext;
  if (!context || context.userId !== before.userId)
    throw Error('Vendor context is unavailable. Resolve it before onboarding.');
  if (!['READY', 'ONBOARDING_REQUIRED'].includes(context.state))
    throw Error(
      'Choose or resolve the existing Vendor workspace; do not create a duplicate business.',
    );
  const existing =
    context.state === 'READY'
      ? before.businesses.find(
          (business) =>
            business.id === context.context?.businessId &&
            activeVendor(business),
        )
      : undefined;
  if (context.state === 'READY' && !existing)
    throw Error(
      'Vendor membership metadata is inconsistent. Refresh before onboarding.',
    );
  if (existing) {
    await saveOperationalContacts(existing, validated, generation);
    return { businessId: existing.id, me: before };
  }

  const displayName = input.contactPerson.trim();
  const profile = await vtFetch<{ display_name: string }>(
    '/api/v1/me/profile',
    {
      method: 'PATCH',
      body: JSON.stringify({ displayName }),
    },
  );
  assertVendorSession(generation);
  if (profile.data?.display_name !== displayName) {
    throw new Error(
      'Your contact name was not saved. Please retry before creating a business.',
    );
  }

  let businessId: string;
  try {
    const created = await vtFetch<{ id: string }>('/api/v1/businesses', {
      method: 'POST',
      body: JSON.stringify({
        name: input.businessName.trim(),
        kind: 'VENDOR',
        capabilities: ['BUYER', 'SELLER'],
      }),
    });
    assertVendorSession(generation);
    if (!created.data?.id)
      throw new Error('Business creation returned no business ID.');
    businessId = created.data.id;
  } catch (failure) {
    // A lost response can follow a committed create. Recover only a new,
    // authenticated membership, then avoid creating a duplicate on retry.
    const recovered = await authApiService.getMe().catch(() => null);
    assertVendorSession(generation);
    const candidates =
      recovered?.businesses.filter(
        (business) =>
          activeVendor(business) &&
          !before.businesses.some((previous) => previous.id === business.id) &&
          business.name === input.businessName.trim(),
      ) ?? [];
    if (candidates.length === 1 && recovered?.userId === before.userId) {
      const newBusiness = candidates[0]!;
      const confirmed = await authApiService.getMe(newBusiness.id);
      assertVendorSession(generation);
      if (
        confirmed?.userId === before.userId &&
        confirmed.vendorContext?.state === 'READY' &&
        confirmed.vendorContext.context?.businessId === newBusiness.id
      ) {
        await saveOperationalContacts(newBusiness, validated, generation);
        return { businessId: newBusiness.id, me: confirmed };
      }
    }
    throw failure;
  }

  const me = await authApiService.getMe(businessId).catch(() => null);
  assertVendorSession(generation);
  if (!me)
    throw new Error(
      'Business was created, but your session could not refresh. Reload to continue.',
    );
  const confirmed = me.businesses.find(
    (business) => business.id === businessId && activeVendor(business),
  );
  if (
    !confirmed ||
    me.userId !== before.userId ||
    me.vendorContext?.state !== 'READY' ||
    me.vendorContext.context?.businessId !== businessId
  )
    throw new Error(
      'Business was created, but its membership is not active yet. Reload to check its status.',
    );
  await saveOperationalContacts(confirmed, validated, generation);
  return { businessId, me };
}

async function saveOperationalContacts(
  business: BusinessMembership,
  input: ConnectedOnboardingInput,
  generation: number,
) {
  assertVendorSession(generation);
  const businessId = business.id;
  const contact = contactInput(
    contactFields.parse({
      contactName: input.contactPerson,
      contactPhone: input.phone,
    }),
  );
  for (const kind of ['PICKUP', 'DELIVERY'] as const) {
    if (!business.capabilities.includes(kind === 'PICKUP' ? 'SELLER' : 'BUYER'))
      continue;
    const current = await contactService.readDefault(businessId, kind);
    assertVendorSession(generation);
    if (current) {
      if (
        current.contact_name !== contact.contactName ||
        current.phone_e164 !== contact.contactPhone
      )
        throw Error(
          'The business already has a different saved operational contact. Review it in Profile; onboarding will not replace it.',
        );
      continue;
    }
    const saved = await contactService.saveDefault(
      businessId,
      kind,
      contact,
      null,
    );
    assertVendorSession(generation);
    const readback = await contactService.readDefault(businessId, kind);
    assertVendorSession(generation);
    if (!readback || readback.updated_at !== saved.updated_at)
      throw Error(
        'Business created, but operational contact readback is unavailable. Retry without creating a second business.',
      );
  }
}

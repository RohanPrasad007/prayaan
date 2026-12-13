import { z } from 'zod';
import { vtFetch } from '@/lib/api-client';
export type ContactKind = 'PICKUP' | 'DELIVERY';
export function normalizePhone(value: string): string | null {
  const input = value.trim();
  if (!/^[+\d()\s-]+$/.test(input) || (input.match(/\+/g) ?? []).length > 1)
    return null;
  const compact = input.replace(/[()\s-]/g, '');
  if (/^[6-9]\d{9}$/.test(compact)) return `+91${compact}`;
  if (/^0[6-9]\d{9}$/.test(compact)) return `+91${compact.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(compact)) return `+${compact}`;
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}
/** Onboarding requires a callable India mobile; later operational overrides retain their own contract. */
export function normalizeOnboardingPhone(value: string): string | null {
  const normalized = normalizePhone(value);
  return normalized && /^\+91[6-9]\d{9}$/.test(normalized) ? normalized : null;
}
export const contactFields = z.object({
  contactName: z
    .string()
    .trim()
    .min(2, 'Enter the operational contact’s name.')
    .max(160),
  contactPhone: z
    .string()
    .trim()
    .max(40)
    .refine(
      (value) => !value || normalizePhone(value) !== null,
      'Use an India mobile or international phone number.',
    ),
});
export type ContactInput = { contactName: string; contactPhone: string | null };
export type ContactSnapshot = {
  contactName: string | null;
  contactPhone: string | null;
  contactRole: string;
  contactSource: string;
  contactAvailability: string;
  contactPhoneVerification: string;
  contactCapturedAt: string | null;
};
export const snapshotSchema = z.object({
  contactName: z.string().nullable(),
  contactPhone: z.string().nullable(),
  contactRole: z.string(),
  contactSource: z.string(),
  contactAvailability: z.enum(['AVAILABLE', 'MISSING_PHONE']),
  contactPhoneVerification: z.enum(['ACCOUNT_MATCH', 'UNVERIFIED', 'MISSING']),
  contactCapturedAt: z.string().nullable(),
});
const contactRecord = z.object({
  contact_name: z.string(),
  phone_e164: z.string().nullable(),
  phone_verification: z.enum(['ACCOUNT_MATCH', 'UNVERIFIED', 'MISSING']),
  updated_at: z.string(),
});
const defaultEnvelope = z.object({
  businessId: z.string(),
  kind: z.enum(['PICKUP', 'DELIVERY']),
  contact: contactRecord.nullable(),
});
export function contactInput(
  value: z.infer<typeof contactFields>,
): ContactInput {
  const parsed = contactFields.parse(value);
  return {
    contactName: parsed.contactName,
    contactPhone: parsed.contactPhone
      ? normalizePhone(parsed.contactPhone)
      : null,
  };
}
export const contactService = {
  async readDefault(businessId: string, kind: ContactKind) {
    const result = await vtFetch(
      `/api/v1/businesses/${businessId}/operation-contacts/${kind}`,
      { cache: 'no-store' },
    );
    const parsed = defaultEnvelope.safeParse(result.data);
    if (
      !parsed.success ||
      parsed.data.businessId !== businessId ||
      parsed.data.kind !== kind
    )
      throw Error('Confirmed business contact is unavailable.');
    return parsed.data.contact;
  },
  async saveDefault(
    businessId: string,
    kind: ContactKind,
    input: ContactInput,
    expectedUpdatedAt: string | null,
  ) {
    const result = await vtFetch(
      `/api/v1/businesses/${businessId}/operation-contacts/${kind}`,
      { method: 'PUT', body: JSON.stringify({ ...input, expectedUpdatedAt }) },
    );
    const parsed = defaultEnvelope.safeParse(result.data);
    if (
      !parsed.success ||
      parsed.data.businessId !== businessId ||
      parsed.data.kind !== kind ||
      !parsed.data.contact ||
      parsed.data.contact.contact_name !== input.contactName ||
      parsed.data.contact.phone_e164 !== input.contactPhone
    )
      throw Error(
        'Contact save outcome could not be confirmed. Refresh before another edit.',
      );
    return parsed.data.contact;
  },
  async updateBooking(
    consignmentId: string,
    kind: ContactKind,
    input: ContactInput,
    expectedVersion: number,
  ) {
    const result = await vtFetch(
      `/api/v1/consignments/${consignmentId}/contacts/${kind}`,
      { method: 'PUT', body: JSON.stringify({ ...input, expectedVersion }) },
    );
    const parsed = z
      .object({
        consignmentId: z.string(),
        kind: z.enum(['PICKUP', 'DELIVERY']),
        contact: snapshotSchema,
        changed: z.boolean(),
      })
      .safeParse(result.data);
    if (
      !parsed.success ||
      parsed.data.consignmentId !== consignmentId ||
      parsed.data.kind !== kind ||
      parsed.data.contact.contactName !== input.contactName ||
      parsed.data.contact.contactPhone !== input.contactPhone
    )
      throw Error(
        'Booking contact update could not be confirmed. Refresh this shipment.',
      );
    return parsed.data;
  },
};

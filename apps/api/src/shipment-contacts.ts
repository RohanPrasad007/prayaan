import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { Actor } from './http.js';

export type ContactKind = 'PICKUP' | 'DELIVERY';
export type ContactSource =
  'BUSINESS_DEFAULT' | 'BOOKING_OVERRIDE' | 'BOOKING_UPDATE' | 'MISSING';
export type PhoneVerification = 'ACCOUNT_MATCH' | 'UNVERIFIED' | 'MISSING';

export function normalizeContactPhone(value: string): string | null {
  const input = value.trim();
  if (!/^[+\d()\s-]+$/.test(input) || (input.match(/\+/g) ?? []).length > 1)
    return null;
  const compact = input.replace(/[()\s-]/g, '');
  if (/^[6-9]\d{9}$/.test(compact)) return `+91${compact}`;
  if (/^0[6-9]\d{9}$/.test(compact)) return `+91${compact.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(compact)) return `+${compact}`;
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

const phone = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .transform(normalizeContactPhone)
  .refine(
    (value): value is string => value !== null,
    'Use a valid India mobile or international number',
  );

export const contactInputSchema = z
  .object({
    contactName: z.string().trim().min(2).max(160),
    contactPhone: phone.nullable().optional(),
  })
  .strict();

export type ContactInput = z.infer<typeof contactInputSchema>;
export const businessContactInputSchema = contactInputSchema.extend({
  expectedUpdatedAt: z.iso.datetime().nullable().optional(),
});
export const bookingContactInputSchema = contactInputSchema.extend({
  expectedVersion: z.number().int().positive().optional(),
});

export function contactSnapshot(
  input: {
    contactName: string | null;
    contactPhone: string | null;
    phoneVerification: PhoneVerification;
  },
  kind: ContactKind,
  source: ContactSource,
  capturedAt = new Date(),
) {
  return {
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    contactRole: kind === 'PICKUP' ? 'SELLER_PICKUP' : 'BUYER_DELIVERY',
    contactSource: source,
    contactAvailability: input.contactPhone ? 'AVAILABLE' : 'MISSING_PHONE',
    contactPhoneVerification: input.phoneVerification,
    contactCapturedAt: capturedAt.toISOString(),
  };
}

export function contactFromActor(input: ContactInput, actor: Actor) {
  const contactPhone = input.contactPhone ?? null;
  const phoneVerification: PhoneVerification = !contactPhone
    ? 'MISSING'
    : actor.phoneNumber === contactPhone
      ? 'ACCOUNT_MATCH'
      : 'UNVERIFIED';
  return { contactName: input.contactName, contactPhone, phoneVerification };
}

export async function bookingContact(
  client: PoolClient,
  orderId: string,
  businessId: string,
  kind: ContactKind,
  actor: Actor,
  override?: ContactInput,
) {
  if (override)
    return contactSnapshot(
      contactFromActor(override, actor),
      kind,
      'BOOKING_OVERRIDE',
    );
  const result = await client.query(
    'select * from app.booking_operation_contact($1,$2,$3)',
    [orderId, businessId, kind],
  );
  const row = result.rows[0];
  return contactSnapshot(
    row
      ? {
          contactName: row.contact_name as string,
          contactPhone: row.phone_e164 as string | null,
          phoneVerification: row.phone_verification as PhoneVerification,
        }
      : { contactName: null, contactPhone: null, phoneVerification: 'MISSING' },
    kind,
    row ? 'BUSINESS_DEFAULT' : 'MISSING',
  );
}

const contactKeys = new Set([
  'contactName',
  'contactPerson',
  'contactPhone',
  'contactRole',
  'contactSource',
  'contactAvailability',
  'contactPhoneVerification',
  'contactCapturedAt',
]);

export function locationWithContact(
  location: Record<string, unknown>,
  contact: ReturnType<typeof contactSnapshot>,
) {
  return {
    ...Object.fromEntries(
      Object.entries(location).filter(([key]) => !contactKeys.has(key)),
    ),
    ...contact,
  };
}

export function contactFromLocation(location: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(location).filter(([key]) => contactKeys.has(key)),
  );
}

export function contactViewFromLocation(
  location: Record<string, unknown>,
  kind: ContactKind,
) {
  if (typeof location.contactSource === 'string') return location;
  const contactName =
    typeof location.contactName === 'string'
      ? location.contactName
      : typeof location.contactPerson === 'string'
        ? location.contactPerson
        : null;
  const contactPhone =
    typeof location.contactPhone === 'string'
      ? normalizeContactPhone(location.contactPhone)
      : null;
  const source = contactName || contactPhone ? 'LEGACY_LOCATION' : 'MISSING';
  return {
    ...location,
    contactName,
    contactPhone,
    contactRole: kind === 'PICKUP' ? 'SELLER_PICKUP' : 'BUYER_DELIVERY',
    contactSource: source,
    contactAvailability: contactPhone ? 'AVAILABLE' : 'MISSING_PHONE',
    contactPhoneVerification: contactPhone ? 'UNVERIFIED' : 'MISSING',
    contactCapturedAt: null,
  };
}

export function consignmentWithContactView<
  T extends { origin: unknown; destination: unknown },
>(row: T) {
  const origin =
    row.origin && typeof row.origin === 'object'
      ? (row.origin as Record<string, unknown>)
      : {};
  const destination =
    row.destination && typeof row.destination === 'object'
      ? (row.destination as Record<string, unknown>)
      : {};
  return {
    ...row,
    origin: contactViewFromLocation(origin, 'PICKUP'),
    destination: contactViewFromLocation(destination, 'DELIVERY'),
  };
}

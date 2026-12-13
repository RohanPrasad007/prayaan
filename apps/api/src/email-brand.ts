import { z } from 'zod';

/** Validate before trimming so even trailing header controls are rejected. */
export const optionalProductName = z
  .string()
  .regex(
    /^[^\x00-\x1f\x7f]*$/u,
    'Product name must not contain control characters',
  )
  .trim()
  .max(80)
  .transform((value) => value || undefined)
  .optional();

export function emailProductName(value?: string): string {
  return optionalProductName.parse(value) ?? 'VT';
}

/** Keep the authenticated mailbox intact; Nodemailer encodes the display name. */
export function brandedEmailSender(address: string, name: string) {
  return { address: z.email().parse(address), name: emailProductName(name) };
}

import type { CheckoutDestination } from '@/types/service-contracts';

export function destinationRequirements(
  destination: CheckoutDestination,
): string[] {
  const reasons: string[] = [];
  if (destination.city.trim().length < 2)
    reasons.push(
      'Buyer: enter the delivery city using at least two characters.',
    );
  if (destination.address.trim().length < 5)
    reasons.push(
      'Buyer: enter the actual delivery address using at least five characters.',
    );
  if (!destination.pin)
    reasons.push(
      'Buyer: select and confirm the actual saved delivery gate before checkout.',
    );
  if (destination.contactConfirmed !== true || !destination.deliveryContact)
    reasons.push(
      'Buyer: confirm the named delivery receiver and explicitly declare their contact details. A saved gate or account phone alone does not designate a receiver.',
    );
  return reasons;
}

export function actionFailure(error: unknown): string {
  const value = error as { status?: number; message?: string } | null;
  const detail = value?.message || 'The request could not be completed.';
  if (value?.status === 401)
    return 'Your session is no longer confirmed. Sign in again and reopen this same checkout or order before retrying.';
  if (value?.status === 403)
    return `This account or selected business is not authorized for this action. Ask the business owner or select an authorized business, then refresh access. ${detail}`;
  if (value?.status === 422 || value?.status === 400)
    return `Review the entered values and correct them before retrying. ${detail}`;
  return `${detail} Refresh current server state before retrying the same action; do not create a duplicate order or dispatch.`;
}

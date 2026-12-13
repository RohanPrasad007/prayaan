import { isDocumentId } from './document-reviews';
import type { EntityKind } from './entity-verifications';

// Only the two local queues are accepted. Never honor an arbitrary return URL.
export function reviewReturn(
  value: string | null,
  fallback = '/verifications',
) {
  if (!value || value.length > 1500) return fallback;
  const match = /^(\/verifications|\/document-reviews)(\?[^#]*)?$/.exec(value);
  if (!match) return fallback;
  const input = new URLSearchParams(match[2]?.slice(1));
  const out = new URLSearchParams();
  const kinds =
    match[1] === '/verifications'
      ? ['DRIVER', 'VEHICLE']
      : ['DRIVER_ASSET', 'VEHICLE_DOCUMENT'];
  if (kinds.includes(input.get('kind') ?? ''))
    out.set('kind', input.get('kind')!);
  if (
    (match[1] === '/verifications'
      ? ['ALL', 'NEEDS_REVIEW', 'REJECTED']
      : ['ALL', 'NEEDS_REVIEW', 'REJECTED', 'EXPIRED', 'REVIEWED']
    ).includes(input.get('status') ?? '')
  )
    out.set('status', input.get('status')!);
  const offset = Number(input.get('offset'));
  if (Number.isInteger(offset) && offset > 0 && offset <= 10000)
    out.set('offset', String(offset));
  const search = input.get('search')?.trim().slice(0, 100);
  if (search && match[1] === '/verifications') out.set('search', search);
  return match[1] + (out.size ? '?' + out : '');
}
export function subjectReviewLink(
  kind: EntityKind,
  id: string,
  from: string,
  documentId?: string | null,
) {
  const query = new URLSearchParams({ returnTo: reviewReturn(from) });
  if (documentId && isDocumentId(documentId)) query.set('document', documentId);
  return `/verifications/${kind}/${id}?${query}`;
}

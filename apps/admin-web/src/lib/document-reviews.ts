import { DocumentReviewError } from './review-errors';
import { platformFetch, PlatformError } from './platform';

export const documentKinds = ['DRIVER_ASSET', 'VEHICLE_DOCUMENT'] as const;
export type DocumentKind = (typeof documentKinds)[number];
export type ReviewDecision =
  'MANUALLY_REVIEWED' | 'REJECTED' | 'SUSPECTED_FORGERY';
export const decisionLabels: Record<ReviewDecision, string> = {
  MANUALLY_REVIEWED: 'Manually reviewed',
  REJECTED: 'Rejected',
  SUSPECTED_FORGERY: 'Suspected forgery',
};
export interface ReviewRow {
  id: string;
  decision: ReviewDecision;
  checks_performed: string[];
  reason: string;
  expires_on: string | null;
  reviewer_user_id: string;
  created_at: string;
}
export interface DocumentRow {
  kind: DocumentKind;
  id: string;
  subject_id: string;
  owner_business_id: string | null;
  document_type: string;
  uploaded_at: string;
  subject_label?: string;
  subject_ref?: string;
  business_name?: string;
  review_expires_on?: string | null;
  latest_decision: ReviewDecision | null;
  reviewed_at: string | null;
}
export interface DocumentDetail {
  kind: DocumentKind;
  id: string;
  subjectId: string;
  ownerBusinessId: string | null;
  documentType: string;
  status: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string | null;
  submittedByAuthUserId: string | null;
  validUntil: string | null;
  signedReadUrl: string | null;
  previewError?: 'STORAGE_UNAVAILABLE' | null;
  expiresInSeconds: number | null;
  reviews: ReviewRow[];
  officialVerification: false;
  reviewState?: {
    submissionStatus: string;
    isLatestSubmission: boolean;
    entityApproval: {
      status: string;
      documentsCurrent: boolean;
      ready: boolean;
      blockers: string[];
    };
  } | null;
}
export interface ReviewInput {
  decision: ReviewDecision;
  checksPerformed: string[];
  reason: string;
  expiresOn: string | null;
}
export function isDocumentKind(value: string): value is DocumentKind {
  return documentKinds.some((kind) => kind === value);
}
export function isDocumentId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
function invalidResponse(): never {
  throw new DocumentReviewError(
    'INVALID_REVIEW_RESPONSE',
    'The document service returned an invalid response. Refresh before reviewing.',
  );
}
const nullableText = (value: unknown) =>
  value === null || typeof value === 'string';
const nullableDate = (value: unknown) =>
  value === null ||
  (typeof value === 'string' && Number.isFinite(Date.parse(value)));
function isDecision(value: unknown): value is ReviewDecision {
  return typeof value === 'string' && Object.hasOwn(decisionLabels, value);
}
export async function loadQueue(
  kind: string,
  offset: number,
  signal: AbortSignal,
  status = 'ALL',
) {
  const query = new URLSearchParams({ limit: '25', offset: String(offset) });
  if (kind) query.set('kind', kind);
  query.set('status', status);
  const result = await platformFetch<{
    data: DocumentRow[];
    nextOffset: number | null;
  }>(`/document-review-queue?${query}`, { signal });
  if (
    !Array.isArray(result.data) ||
    result.data.length > 25 ||
    !(
      result.nextOffset === null ||
      (Number.isInteger(result.nextOffset) &&
        result.nextOffset === offset + 25 &&
        result.nextOffset <= 10000)
    ) ||
    !result.data.every(
      (row) =>
        row &&
        isDocumentKind(row.kind) &&
        isDocumentId(row.id) &&
        typeof row.subject_id === 'string' &&
        typeof row.document_type === 'string' &&
        nullableText(row.owner_business_id) &&
        nullableDate(row.reviewed_at) &&
        Number.isFinite(Date.parse(row.uploaded_at)) &&
        (row.latest_decision === null || isDecision(row.latest_decision)) &&
        (!kind || row.kind === kind),
    )
  )
    invalidResponse();
  return result;
}
export async function loadDocument(
  kind: DocumentKind,
  id: string,
  signal?: AbortSignal,
) {
  const { data } = await platformFetch<{ data: DocumentDetail }>(
    `/document-reviews/${kind}/${id}`,
    { signal },
  );
  if (
    !data ||
    data.kind !== kind ||
    data.id !== id ||
    data.officialVerification !== false ||
    typeof data.subjectId !== 'string' ||
    typeof data.documentType !== 'string' ||
    typeof data.status !== 'string' ||
    typeof data.mimeType !== 'string' ||
    !Number.isSafeInteger(data.sizeBytes) ||
    data.sizeBytes <= 0 ||
    data.sizeBytes > 10485760 ||
    !nullableText(data.ownerBusinessId) ||
    !nullableText(data.submittedByAuthUserId) ||
    !nullableDate(data.uploadedAt) ||
    !nullableDate(data.validUntil) ||
    !(data.signedReadUrl === null || typeof data.signedReadUrl === 'string') ||
    !(
      data.expiresInSeconds === null ||
      (Number.isFinite(data.expiresInSeconds) &&
        data.expiresInSeconds > 0 &&
        data.expiresInSeconds <= 300)
    ) ||
    (data.reviewState != null &&
      (typeof data.reviewState.submissionStatus !== 'string' ||
        typeof data.reviewState.isLatestSubmission !== 'boolean' ||
        !data.reviewState.entityApproval ||
        typeof data.reviewState.entityApproval.status !== 'string' ||
        typeof data.reviewState.entityApproval.ready !== 'boolean' ||
        typeof data.reviewState.entityApproval.documentsCurrent !== 'boolean' ||
        !Array.isArray(data.reviewState.entityApproval.blockers) ||
        !data.reviewState.entityApproval.blockers.every(
          (value) => typeof value === 'string',
        ))) ||
    !Array.isArray(data.reviews) ||
    !data.reviews.every(
      (review) =>
        review &&
        typeof review.id === 'string' &&
        isDecision(review.decision) &&
        Array.isArray(review.checks_performed) &&
        review.checks_performed.every((check) => typeof check === 'string') &&
        typeof review.reason === 'string' &&
        nullableDate(review.expires_on) &&
        typeof review.reviewer_user_id === 'string' &&
        Number.isFinite(Date.parse(review.created_at)),
    )
  )
    invalidResponse();
  return data;
}
export function evidenceUrl(detail: DocumentDetail) {
  if (!detail.signedReadUrl || !detail.uploadedAt || !detail.expiresInSeconds)
    return null;
  try {
    const url = new URL(detail.signedReadUrl);
    // Only the canonical VT private Storage origin; never embed arbitrary returned HTML/URLs.
    if (
      url.origin !== 'https://aqziacloliklfqxvtzjj.supabase.co' ||
      url.username ||
      url.password ||
      !url.pathname.startsWith('/storage/v1/object/sign/') ||
      !url.searchParams.get('token')
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
export function documentSnapshot(detail: DocumentDetail) {
  return JSON.stringify([
    detail.kind,
    detail.id,
    detail.subjectId,
    detail.reviewState,
    detail.status,
    detail.uploadedAt,
    detail.validUntil,
    detail.reviews[0]?.id ?? null,
  ]);
}
export function indiaToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
export function reviewInput(
  decision: ReviewDecision,
  checks: string,
  reason: string,
  expiry: string,
  validUntil: string | null,
  retrying = false,
): ReviewInput {
  const checksPerformed = checks
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (
    checksPerformed.length < 1 ||
    checksPerformed.length > 12 ||
    checksPerformed.some((line) => line.length < 3 || line.length > 160)
  )
    throw new DocumentReviewError(
      'INVALID_REVIEW_CHECKS',
      'Describe 1â€“12 checks, one per line, with 3â€“160 characters each.',
    );
  if (reason.trim().length < 5 || reason.trim().length > 1000)
    throw new DocumentReviewError(
      'INVALID_REVIEW_REASON',
      'Enter a reason of 5â€“1000 characters.',
    );
  let expiresOn: string | null = null;
  if (decision === 'MANUALLY_REVIEWED') {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(expiry) ||
      !Number.isFinite(Date.parse(expiry)) ||
      new Date(expiry).toISOString().slice(0, 10) !== expiry ||
      (!retrying && expiry < indiaToday())
    )
      throw new DocumentReviewError(
        'INVALID_REVIEW_EXPIRY',
        'Choose a valid review expiry on or after today in India.',
      );
    if (validUntil && expiry > validUntil.slice(0, 10))
      throw new DocumentReviewError(
        'REVIEW_OUTLIVES_DOCUMENT',
        'Review expiry cannot outlive this document.',
      );
    expiresOn = expiry;
  }
  return { decision, checksPerformed, reason: reason.trim(), expiresOn };
}
async function digest(value: string) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
// Only opaque keys and hashes persist. No document URL, review reason, checks or identity document enters storage.
export async function hasPendingReview(
  actor: string,
  kind: string,
  id: string,
) {
  const slot = `vt:document-review:${await digest(JSON.stringify([actor, kind, id]))}`;
  try {
    return Boolean(sessionStorage.getItem(slot));
  } catch {
    throw new DocumentReviewError(
      'RETRY_STORAGE_REQUIRED',
      'Cannot read the review retry record. Enable session storage before reviewing.',
    );
  }
}
export async function reviewAttempt(
  actor: string,
  kind: string,
  id: string,
  input: unknown,
) {
  const slot = `vt:document-review:${await digest(JSON.stringify([actor, kind, id]))}`;
  const hash = await digest(JSON.stringify(input));
  let saved: { key: string; hash: string } | null = null;
  try {
    const raw = sessionStorage.getItem(slot);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!isDocumentId(parsed.key) || !/^[a-f0-9]{64}$/.test(parsed.hash))
        throw new Error('Invalid retry record');
      saved = parsed;
    }
  } catch {
    throw new DocumentReviewError(
      'RETRY_RECORD_UNREADABLE',
      'Cannot read the review retry record. Keep this page open and resolve storage access before submitting.',
    );
  }
  if (saved && saved.hash !== hash)
    throw new DocumentReviewError(
      'EARLIER_DECISION_PENDING',
      'An earlier decision has an unresolved result. Re-enter that exact decision and retry before submitting another.',
    );
  const attempt = saved ?? { key: crypto.randomUUID(), hash };
  try {
    sessionStorage.setItem(slot, JSON.stringify(attempt));
  } catch {
    throw new DocumentReviewError(
      'RETRY_KEY_UNAVAILABLE',
      'Cannot preserve a safe retry key. Enable session storage before submitting.',
    );
  }
  return {
    ...attempt,
    reused: Boolean(saved),
    clear() {
      if (sessionStorage.getItem(slot) === JSON.stringify(attempt))
        sessionStorage.removeItem(slot);
    },
  };
}
export function isDefinitiveReviewError(error: unknown) {
  return (
    error instanceof PlatformError &&
    error.status >= 400 &&
    error.status < 500 &&
    ![408, 429].includes(error.status) &&
    (error.status !== 409 ||
      Boolean(
        error.code &&
        ![
          'REQUEST_IN_PROGRESS',
          'REQUEST_RECONCILIATION_REQUIRED',
          'IDEMPOTENCY_ACCESS_CHANGED',
          'IDEMPOTENCY_MISMATCH',
        ].includes(error.code),
      ))
  );
}

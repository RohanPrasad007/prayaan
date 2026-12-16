import { platformFetch } from './platform';
import { isDocumentId } from './document-reviews';
export type EntityVerificationErrorCode =
  | 'INVALID_ENTITY_RESPONSE'
  | 'INVALID_ENTITY_RETRY'
  | 'EARLIER_ENTITY_PENDING'
  | 'ENTITY_REPLY_UNCONFIRMED';
export class EntityVerificationError extends Error {
  constructor(
    public readonly code: EntityVerificationErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export type EntityKind = 'DRIVER' | 'VEHICLE';
export interface Verification {
  kind: EntityKind;
  id: string;
  label: string;
  publicRef: string;
  businessName: string;
  status: string;
  finalDecision?: {
    decision: 'APPROVE' | 'REJECT' | null;
    reason: string | null;
    decidedAt: string | null;
  } | null;
  revision: number;
  canApprove: boolean;
  blockers: string[];
  officialVerification: false;
  documents: {
    id: string | null;
    documentType: string;
    required?: boolean;
    uploaded: boolean;
    current: boolean;
    independent: boolean;
    reviewDecision: string | null;
    reviewExpiresOn: string | null;
  }[];
}
export interface Decision {
  decision: 'APPROVE' | 'REJECT';
  reason: string;
  expectedRevision: number;
}
export function isEntityKind(kind: string): kind is EntityKind {
  return kind === 'DRIVER' || kind === 'VEHICLE';
}
export async function loadVerification(
  kind: EntityKind,
  id: string,
  signal?: AbortSignal,
) {
  const { data } = await platformFetch<{ data: Verification }>(
    `/verifications/${kind}/${id}`,
    { signal },
  );
  if (
    !data ||
    data.kind !== kind ||
    data.id !== id ||
    data.officialVerification !== false ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0 ||
    typeof data.canApprove !== 'boolean' ||
    !['label', 'publicRef', 'businessName', 'status'].every(
      (key) => typeof data[key as keyof Verification] === 'string',
    ) ||
    !Array.isArray(data.blockers) ||
    !data.blockers.every((x) => typeof x === 'string') ||
    !Array.isArray(data.documents) ||
    !data.documents.every(
      (d) =>
        d &&
        (d.id === null || isDocumentId(d.id)) &&
        typeof d.documentType === 'string' &&
        ['uploaded', 'current', 'independent'].every(
          (k) => typeof d[k as keyof typeof d] === 'boolean',
        ),
    )
  ) {
    throw new EntityVerificationError(
      'INVALID_ENTITY_RESPONSE',
      'Invalid verification response. Reload before deciding.',
    );
  }
  return data;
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
// Persist only hashes, an opaque key and the revision. Never persist evidence or reasons.
export async function decisionAttempt(
  actor: string,
  kind: EntityKind,
  id: string,
  input: Decision,
) {
  const slot = `vt:entity-verification:${await digest(JSON.stringify([actor, kind, id]))}`;
  const raw = sessionStorage.getItem(slot);
  const saved = raw ? JSON.parse(raw) : null;
  if (
    saved &&
    (!isDocumentId(saved.key) ||
      !/^[a-f0-9]{64}$/.test(saved.hash) ||
      !Number.isSafeInteger(saved.revision) ||
      saved.revision < 0)
  )
    throw new EntityVerificationError(
      'INVALID_ENTITY_RETRY',
      'Invalid retry record. Resolve the earlier decision before continuing.',
    );
  const body = {
    ...input,
    expectedRevision: saved?.revision ?? input.expectedRevision,
  };
  const hash = await digest(JSON.stringify(body));
  if (saved && saved.hash !== hash)
    throw new EntityVerificationError(
      'EARLIER_ENTITY_PENDING',
      'An earlier decision has an uncertain result. Re-enter the exact decision and reason to retry it.',
    );
  const attempt = saved ?? {
    key: crypto.randomUUID(),
    hash,
    revision: body.expectedRevision,
  };
  sessionStorage.setItem(slot, JSON.stringify(attempt));
  return {
    body,
    key: attempt.key as string,
    clear() {
      if (sessionStorage.getItem(slot) === JSON.stringify(attempt))
        sessionStorage.removeItem(slot);
    },
  };
}

export async function hasPendingEntityDecision(
  actor: string,
  kind: EntityKind,
  id: string,
): Promise<boolean> {
  const slot = `vt:entity-verification:${await digest(JSON.stringify([actor, kind, id]))}`;
  return sessionStorage.getItem(slot) !== null;
}

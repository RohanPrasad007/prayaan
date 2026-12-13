import express from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
  role: 'ADMIN' as string | null,
  member: true,
  signerFails: false,
  query: vi.fn(),
  sign: vi.fn(),
}));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mock.query },
}));
vi.mock('../storage.js', () => ({
  storage: () => ({ createSignedUrl: mock.sign }),
}));
import documents from './documents.js';
import driverKyc from './driver-kyc.js';
import platform from './platform.js';
import { type AuthedRequest, errorHandler } from '../http.js';
const id = '11111111-1111-4111-8111-111111111111';
const state = {
  submissionStatus: 'PENDING_REVIEW',
  isLatestSubmission: true,
  manualReview: {
    decision: 'REJECTED',
    reason: 'Upload an uncropped certificate',
    reviewedAt: '2026-12-11T12:00:00+00:00',
    expiresOn: null,
    expired: false,
  },
  entityApproval: {
    status: 'REJECTED',
    documentsCurrent: false,
    ready: false,
    blockers: ['REGISTRATION_CERTIFICATE: rejected; upload replacement'],
  },
  officialVerification: false,
};
beforeEach(() => {
  mock.role = 'ADMIN';
  mock.member = true;
  mock.signerFails = false;
  mock.query.mockReset();
  mock.sign.mockReset();
  mock.sign.mockImplementation(async () =>
    mock.signerFails
      ? { error: { message: 'private provider detail' }, data: null }
      : {
          error: null,
          data: {
            signedUrl:
              'https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/controlled/evidence.pdf?token=controlled-only',
          },
        },
  );
  mock.query.mockImplementation(async (sql: string) => {
    if (sql.includes('app.platform_role()'))
      return {
        rows: [{ role: mock.role, platform_role: mock.role }],
        rowCount: 1,
      };
    if (sql.includes('app.business_memberships'))
      return { rows: mock.member ? [{}] : [], rowCount: mock.member ? 1 : 0 };
    if (sql.includes('insert into app.platform_audit'))
      return { rows: [], rowCount: 1 };
    if (sql.includes('jsonb_agg(r)'))
      return {
        rows: [
          {
            state,
            reviews: [
              {
                id,
                decision: 'REJECTED',
                reason: state.manualReview.reason,
                expires_on: null,
                created_at: state.manualReview.reviewedAt,
                reviewer_user_id: 'staff-private',
                checks_performed: ['STAFF ONLY CHECK'],
              },
            ],
          },
        ],
      };
    if (sql.includes('from app.vehicle_documents'))
      return {
        rows: [
          {
            id,
            vehicle_id: id,
            owner_business_id: id,
            document_type: 'REGISTRATION_CERTIFICATE',
            status: 'PENDING_REVIEW',
            file_name: 'certificate.pdf',
            mime_type: 'application/pdf',
            file_size_bytes: 100,
            storage_path: 'private-object',
            uploaded_at: '2026-12-11T11:00:00Z',
            reviewed_by_auth_user_id: 'staff-private',
            review_state: state,
          },
        ],
      };
    return { rows: [] };
  });
});
async function call(path: string) {
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    (request as AuthedRequest).actor = {
      userId: 'controlled-user',
      sessionId: 'test',
      sessionCreatedAt: new Date(),
    };
    next();
  });
  app.use(documents, driverKyc, platform, errorHandler);
  const server = app.listen(0),
    address = server.address();
  if (!address || typeof address === 'string') throw Error('No port');
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
    return {
      status: response.status,
      headers: response.headers,
      body: await response.json(),
    };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
it('owner document reads separate unchanged submission from latest rejection and exclude reviewer identity/checks', async () => {
  for (const path of [`/documents?businessId=${id}`, `/documents/${id}`]) {
    const result = await call(path);
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toContain('no-store');
    const doc = Array.isArray(result.body.data)
      ? result.body.data[0]
      : result.body.data;
    expect(doc.status).toBe('PENDING_REVIEW');
    expect(doc.reviewState.manualReview).toEqual(state.manualReview);
    expect(doc.rejectionReason).toBe(state.manualReview.reason);
    expect(doc.reviewedByAuthUserId).toBeNull();
    expect(JSON.stringify(doc)).not.toContain('staff-private');
    expect(JSON.stringify(doc)).not.toContain('STAFF ONLY CHECK');
  }
});
it('an unrelated business member cannot read a vehicle document', async () => {
  mock.member = false;
  expect((await call(`/documents/${id}`)).status).toBe(403);
});
it('Admin metadata remains available when Storage cannot sign, with no leaked provider detail or approval capability', async () => {
  mock.signerFails = true;
  const result = await call(
    `/platform/document-reviews/VEHICLE_DOCUMENT/${id}`,
  );
  expect(result.status).toBe(200);
  expect(result.headers.get('cache-control')).toBe('private, no-store');
  expect(result.body.data.reviewState.manualReview.decision).toBe('REJECTED');
  expect(result.body.data.reviews[0].reason).toBe(state.manualReview.reason);
  expect(result.body.data.previewError).toBe('STORAGE_UNAVAILABLE');
  expect(result.body.data.signedReadUrl).toBeNull();
  expect(result.body.data.expiresInSeconds).toBeNull();
  expect(JSON.stringify(result.body)).not.toContain('private provider detail');
});
it('Admin private preview renewal signs for at most five minutes', async () => {
  const result = await call(
    `/platform/document-reviews/VEHICLE_DOCUMENT/${id}`,
  );
  expect(result.status).toBe(200);
  expect(result.body.data.expiresInSeconds).toBe(300);
  expect(mock.sign).toHaveBeenCalledWith('private-object', 300);
});
it('nonstaff cannot obtain Admin history or evidence links', async () => {
  mock.role = null;
  expect(
    (await call(`/platform/document-reviews/VEHICLE_DOCUMENT/${id}`)).status,
  ).toBe(403);
  expect(mock.sign).not.toHaveBeenCalled();
});

it('Fleet Driver status metadata skips private signing and retains the business permission check', async () => {
  mock.query.mockImplementation(async (sql: string) => {
    if (sql.includes('select owner_business_id,kyc_status'))
      return {
        rows: [
          {
            owner_business_id: id,
            kyc_status: 'SUBMITTED',
            kyc_submitted_at: '2026-12-11T10:00:00Z',
          },
        ],
      };
    if (sql.includes('FROM app.business_memberships'))
      return { rows: [{}], rowCount: 1 };
    if (sql.includes('from app.driver_kyc_assets'))
      return {
        rows: [
          {
            id,
            document_type: 'AADHAAR_FRONT',
            storage_path: 'private-object',
            status: 'READY',
            mime_type: 'image/png',
            submitted_at: '2026-12-11T10:00:00Z',
            created_at: '2026-12-11T10:00:00Z',
            review_state: { ...state, submissionStatus: 'READY' },
          },
        ],
      };
    return { rows: [] };
  });
  const result = await call(`/drivers/${id}/kyc-documents?metadataOnly=true`);
  expect(result.status).toBe(200);
  expect(result.body.data.documents[0]).toMatchObject({
    signedReadUrl: null,
    expiresInSeconds: null,
  });
  expect(mock.sign).not.toHaveBeenCalled();
  expect(
    mock.query.mock.calls.some(([sql]) =>
      String(sql).includes('FROM app.business_memberships'),
    ),
  ).toBe(true);
});

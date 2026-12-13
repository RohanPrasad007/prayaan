import { Blob as NodeBlob } from 'node:buffer';
import { ApiDriverRepository } from './ApiDriverRepository';
import { mobileApi } from './apiClient';

jest.mock('./apiClient', () => ({
  mobileApi: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    getSessionGeneration: () => 0,
    assertSessionGeneration: () => {},
    invalidateDriverIdentity: jest.fn(),
  },
}));

const api = mobileApi as unknown as {
  get: jest.Mock;
  post: jest.Mock;
  put: jest.Mock;
};
jest.mock('./credentialStorage', () => ({
  isCredentialStorageAvailable: () => true,
}));
jest.mock('../pushNotificationService', () => ({
  PushNotificationService: {},
}));
const identity = {
  app: 'driver',
  userId: 'user-a',
  state: 'READY',
  context: {
    driverId: '11111111-1111-4111-8111-111111111111',
    driverName: 'Enrolled Driver',
    fleetName: 'Enrolled Fleet',
  },
};
const assetId = '550e8400-e29b-41d4-a716-446655440000';
const jpeg = new NodeBlob([
  Uint8Array.of(0xff, 0xd8, 0xff),
  new Uint8Array(1021),
]);
const png = new NodeBlob([
  Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  new Uint8Array(2040),
]);
const originalFetch = global.fetch;

beforeEach(() => {
  jest.resetAllMocks();
  api.get.mockImplementation(async (path: string) =>
    path.endsWith('/driver')
      ? identity
      : path.endsWith('/dashboard')
        ? {
            driver: {
              id: '11111111-1111-4111-8111-111111111111',
              status: 'ACTIVE',
              kycStatus: 'PENDING',
            },
          }
        : [],
  );
  global.fetch = jest.fn(async () => ({
    ok: true,
    status: 200,
    blob: async () => jpeg,
  })) as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

it('does not treat a failed upload intent as a captured document', async () => {
  api.post.mockRejectedValueOnce(
    Object.assign(new Error('Storage unavailable'), {
      code: 'STORAGE_UNAVAILABLE',
    }),
  );
  const repo = new ApiDriverRepository();
  const uploaded = await repo.uploadKYCDocument('front', 'file:///front.jpg');
  expect(uploaded.success).toBe(false);
  const status = await repo.getKYCStatus();
  expect(status.success && status.data.aadhaarFrontCaptured).toBe(false);
});

it('requires the signed PUT and server completion to succeed', async () => {
  const repo = new ApiDriverRepository();
  api.post.mockResolvedValue({
    assetId,
    signedUrl: 'https://storage.test/upload',
  });
  (global.fetch as jest.Mock)
    .mockResolvedValueOnce({ ok: true, blob: async () => jpeg })
    .mockResolvedValueOnce({ ok: false, status: 503 });
  expect(
    (await repo.uploadKYCDocument('front', 'file:///front.jpg')).success,
  ).toBe(false);
  expect(api.post).toHaveBeenCalledTimes(1);

  (global.fetch as jest.Mock)
    .mockResolvedValueOnce({ ok: true, blob: async () => jpeg })
    .mockResolvedValueOnce({ ok: true, status: 200 });
  api.post
    .mockResolvedValueOnce({
      assetId,
      signedUrl: 'https://storage.test/upload',
    })
    .mockRejectedValueOnce(new Error('Completion failed'));
  expect(
    (await repo.uploadKYCDocument('front', 'file:///front.jpg')).success,
  ).toBe(false);
});

it('uses the actual image size and only marks a server-ready asset uploaded', async () => {
  const repo = new ApiDriverRepository();
  api.post
    .mockResolvedValueOnce({
      assetId,
      signedUrl: 'https://storage.test/upload',
    })
    .mockResolvedValueOnce({ assetId, status: 'READY' });
  api.get.mockImplementation(async (path: string) =>
    path.endsWith('/driver')
      ? identity
      : path.endsWith('/dashboard')
        ? {
            driver: {
              id: '11111111-1111-4111-8111-111111111111',
              status: 'ACTIVE',
              kycStatus: 'PENDING',
            },
          }
        : [{ id: assetId, document_type: 'AADHAAR_FRONT', status: 'READY' }],
  );
  const uploaded = await repo.uploadKYCDocument('front', 'file:///front.jpg');
  expect(uploaded.success && uploaded.data.documentAssetIds?.front).toBe(
    assetId,
  );
  expect(api.post).toHaveBeenCalledWith('/api/v1/driver/kyc-upload-intents', {
    documentType: 'AADHAAR_FRONT',
    mimeType: 'image/jpeg',
    sizeBytes: 1024,
  });
});

it('does not synthesize submission or approval when the API rejects them', async () => {
  const repo = new ApiDriverRepository();
  api.post.mockRejectedValueOnce(
    Object.assign(new Error('Documents incomplete'), {
      code: 'KYC_DOCUMENTS_INCOMPLETE',
    }),
  );
  expect(
    (
      await repo.submitKYC('v1.0', [
        assetId,
        '550e8400-e29b-41d4-a716-446655440001',
      ])
    ).success,
  ).toBe(false);
  api.post.mockRejectedValueOnce(
    Object.assign(new Error('Approval unavailable'), { code: 'NOT_FOUND' }),
  );
  expect((await repo.simulateKYCState('approved')).success).toBe(false);
  const profile = await repo.getDriverProfile();
  expect(profile.success && profile.data.kycStatus).toBe('pending');
});

it('returns an error when server documents cannot be read', async () => {
  api.get.mockImplementation(async (path: string) => {
    if (path.endsWith('/driver')) return identity;
    if (path.endsWith('/dashboard'))
      return {
        driver: {
          id: '11111111-1111-4111-8111-111111111111',
          status: 'ACTIVE',
          kycStatus: 'PENDING',
        },
      };
    throw new Error('Network unavailable');
  });
  expect((await new ApiDriverRepository().getKYCStatus()).success).toBe(false);
});

it('reads local file:// images when fetch returns status 0 (ok: false) on React Native', async () => {
  const repo = new ApiDriverRepository();
  (global.fetch as jest.Mock)
    .mockResolvedValueOnce({
      ok: false,
      status: 0,
      blob: async () => png,
    })
    .mockResolvedValueOnce({ ok: true, status: 200 });
  api.post
    .mockResolvedValueOnce({
      assetId,
      signedUrl: 'https://storage.test/upload',
    })
    .mockResolvedValueOnce({ assetId, status: 'READY' });
  api.get.mockImplementation(async (path: string) =>
    path.endsWith('/driver')
      ? identity
      : path.endsWith('/dashboard')
        ? {
            driver: {
              id: '11111111-1111-4111-8111-111111111111',
              status: 'ACTIVE',
              kycStatus: 'PENDING',
            },
          }
        : [{ id: assetId, document_type: 'AADHAAR_FRONT', status: 'READY' }],
  );

  const uploaded = await repo.uploadKYCDocument(
    'front',
    'content://media/external/images/media/42',
  );
  expect(uploaded.success && uploaded.data.documentAssetIds?.front).toBe(
    assetId,
  );
  expect(api.post).toHaveBeenCalledWith('/api/v1/driver/kyc-upload-intents', {
    documentType: 'AADHAAR_FRONT',
    mimeType: 'image/png',
    sizeBytes: 2048,
  });
});

it('falls back to XMLHttpRequest when fetch rejects on a local content:// URI', async () => {
  const originalXhr = global.XMLHttpRequest;
  class MockXhr {
    status = 0;
    responseType = '';
    response = jpeg;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    open() {}
    send() {
      this.onload?.();
    }
  }
  global.XMLHttpRequest = MockXhr as unknown as typeof XMLHttpRequest;

  try {
    const repo = new ApiDriverRepository();
    (global.fetch as jest.Mock)
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce({ ok: true, status: 200 });
    api.post
      .mockResolvedValueOnce({
        assetId,
        signedUrl: 'https://storage.test/upload',
      })
      .mockResolvedValueOnce({ assetId, status: 'READY' });
    api.get.mockImplementation(async (path: string) =>
      path.endsWith('/driver')
        ? identity
        : path.endsWith('/dashboard')
          ? {
              driver: {
                id: '11111111-1111-4111-8111-111111111111',
                status: 'ACTIVE',
                kycStatus: 'PENDING',
              },
            }
          : [{ id: assetId, document_type: 'AADHAAR_FRONT', status: 'READY' }],
    );

    const uploaded = await repo.uploadKYCDocument(
      'front',
      'content://media/external/images/media/43',
    );
    expect(uploaded.success && uploaded.data.documentAssetIds?.front).toBe(
      assetId,
    );
  } finally {
    global.XMLHttpRequest = originalXhr;
  }
});

it('rejects unsupported bytes before requesting a KYC upload intent', async () => {
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: true,
    blob: async () => new NodeBlob(['GIF89a'], { type: 'image/jpeg' }),
  });
  const result = await new ApiDriverRepository().uploadKYCDocument(
    'front',
    'file:///front.jpg',
  );
  expect(result).toMatchObject({
    success: false,
    error: { message: 'Unsupported image format. Choose a JPEG or PNG image.' },
  });
  expect(api.post).not.toHaveBeenCalled();
});

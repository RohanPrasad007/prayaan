import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, mobileApi } from './api/apiClient';
import * as files from './packetFileStore';
import {
  loadDocumentPacket,
  openPacketDocument,
  clearTripDocumentCache,
  documentAvailable,
} from './tripDocumentPacket';
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/src/repositories/local/SqliteSyncRepository', () => ({
  ACTIVE_DRIVER_KEY: 'driver',
}));
jest.mock('./api/apiClient', () => ({
  ApiError: class extends Error {
    status: number;
    constructor(code: number) {
      super('Denied');
      this.status = code;
    }
  },
  mobileApi: {
    get: jest.fn(),
    getPdfBytes: jest.fn(),
    getDocumentFile: jest.fn(),
  },
}));
jest.mock('./packetFileStore', () => ({
  savePacketFile: jest.fn(async () => 'file:///private.pdf'),
  packetFileExists: jest.fn(async () => true),
  deletePacketFile: jest.fn(),
  deleteAllPacketFiles: jest.fn(),
  sharePacketFile: jest.fn(async (_uri, authorize) => authorize()),
}));
const api = mobileApi as unknown as {
  get: jest.Mock;
  getPdfBytes: jest.Mock;
  getDocumentFile: jest.Mock;
};
const doc = {
  kind: 'E_POD',
  status: 'AVAILABLE',
  source: 'CONFIRMED_HANDOFF',
  official: false,
  issuerBusinessId: null,
  version: 2,
  documentId: 'proof-1',
  expiresAt: null,
  downloadUrl: '/api/v1/trips/trip/consignments/cargo/epod/proof-1/pdf',
  notice: 'Confirmed handoff',
};
const packet = {
  tripId: 'trip',
  revision: 'rev-1',
  generatedAt: '2026-12-07T12:00:00Z',
  consignments: [
    { consignmentId: 'cargo', consignmentRef: 'CON-1', documents: [doc] },
  ],
};
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await clearTripDocumentCache();
  await AsyncStorage.setItem('driver', 'driver-a');
  api.get.mockResolvedValue(packet);
  api.getPdfBytes.mockResolvedValue(Uint8Array.of(37, 80, 68, 70, 45));
});
it('downloads actual authorized bytes once and opens the saved offline copy', async () => {
  await openPacketDocument('trip', 'proof-1');
  expect(api.getPdfBytes).toHaveBeenCalledWith(doc.downloadUrl);
  expect(files.sharePacketFile).toHaveBeenCalledWith(
    'file:///private.pdf',
    expect.any(Function),
    'application/pdf',
  );
  api.get.mockRejectedValue(new TypeError('Network request failed'));
  expect((await loadDocumentPacket('trip')).offline).toBe(true);
  await openPacketDocument('trip', 'proof-1');
  expect(api.getPdfBytes).toHaveBeenCalledTimes(1);
});
it('purges changed revisions and denied access instead of opening stale copies', async () => {
  await openPacketDocument('trip', 'proof-1');
  api.get.mockResolvedValue({ ...packet, revision: 'rev-2' });
  await loadDocumentPacket('trip');
  expect(files.deletePacketFile).toHaveBeenCalledWith('file:///private.pdf');
  api.get.mockRejectedValue(new ApiError(403, 'DENIED', 'Denied'));
  await expect(openPacketDocument('trip', 'proof-1')).rejects.toThrow('Denied');
  expect(files.sharePacketFile).toHaveBeenCalledTimes(1);
});
it('blocks missing/expired documents and interrupted downloads', async () => {
  expect(documentAvailable({ ...doc, status: 'RESTRICTED' })).toBe(false);
  expect(documentAvailable({ ...doc, expiresAt: '2000-01-01T00:00:00Z' })).toBe(
    false,
  );
  api.getPdfBytes.mockRejectedValue(new TypeError('Interrupted'));
  await expect(openPacketDocument('trip', 'proof-1')).rejects.toThrow(
    'Interrupted',
  );
  expect(files.savePacketFile).not.toHaveBeenCalled();
  expect(files.sharePacketFile).not.toHaveBeenCalled();
});
it('does not retain or open a late download after account switch', async () => {
  api.getPdfBytes.mockImplementation(async () => {
    await AsyncStorage.setItem('driver', 'driver-b');
    return new Uint8Array([1]);
  });
  await expect(openPacketDocument('trip', 'proof-1')).rejects.toThrow(
    'Account changed',
  );
  expect(files.savePacketFile).not.toHaveBeenCalled();
  expect(files.sharePacketFile).not.toHaveBeenCalled();
  await clearTripDocumentCache();
  expect(
    (await AsyncStorage.getAllKeys()).filter((k) =>
      k.startsWith('@vt:trip-packet:'),
    ),
  ).toHaveLength(0);
});
it('requires authorization refresh when an offline snapshot is older than 24 hours', async () => {
  await loadDocumentPacket('trip');
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now + 25 * 60 * 60 * 1000);
  api.get.mockRejectedValue(new TypeError('Offline'));
  await expect(loadDocumentPacket('trip')).rejects.toThrow(
    'expired or unavailable',
  );
  jest.restoreAllMocks();
});

it('saves a party PNG with matching MIME and reopens it offline without inventing a PDF', async () => {
  const cargo = '11111111-1111-4111-8111-111111111111',
    bill = '22222222-2222-4222-8222-222222222222';
  const entry = {
    ...doc,
    kind: 'E_WAY_BILL',
    source: 'PARTY_SUPPLIED',
    status: 'MANUALLY_REVIEWED',
    documentId: bill,
    downloadUrl: `/api/v1/consignments/${cargo}/eway/${bill}/download`,
    expiresAt: '2030-01-01T00:00:00Z',
  };
  api.get.mockResolvedValue({
    ...packet,
    consignments: [
      { consignmentId: cargo, consignmentRef: 'CON-1', documents: [entry] },
    ],
  });
  api.getDocumentFile.mockResolvedValue({
    bytes: new Uint8Array([1, 2, 3]),
    mimeType: 'image/png',
    extension: 'png',
  });
  await openPacketDocument('trip', bill);
  expect(api.getDocumentFile).toHaveBeenCalledWith(
    entry.downloadUrl + '?format=file',
  );
  expect(files.savePacketFile).toHaveBeenCalledWith(
    expect.stringMatching(/\.png$/),
    expect.any(Uint8Array),
  );
  expect(files.sharePacketFile).toHaveBeenLastCalledWith(
    'file:///private.pdf',
    expect.any(Function),
    'image/png',
  );
  api.get.mockRejectedValue(new TypeError('Offline'));
  await openPacketDocument('trip', bill);
  expect(api.getDocumentFile).toHaveBeenCalledTimes(1);
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse(entry.expiresAt) + 1);
  await expect(openPacketDocument('trip', bill)).rejects.toThrow(
    /expired|unavailable/,
  );
  jest.restoreAllMocks();
});

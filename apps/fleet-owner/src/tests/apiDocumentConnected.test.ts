import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/api/client/httpClient';
import { ApiDocumentRepository } from '@/api/repositories/apiDocument.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { DocumentService } from '@/services/document.service';
import { retireFleetRequests } from '@/api/client/sessionBoundary';

const vehicleId = '550e8400-e29b-41d4-a716-446655440000';
const documentId = '550e8400-e29b-41d4-a716-446655440001';
const businessId = '550e8400-e29b-41d4-a716-446655440002';

describe('connected fleet documents', () => {
  it('does not complete a private upload under a replacement session', async () => {
    const post = vi.spyOn(httpClient, 'post').mockResolvedValue({
      documentId,
      signedUploadUrl: 'https://storage.example/upload',
    });
    let finish!: (value: unknown) => void;
    const upload = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    vi.stubGlobal('fetch', upload);
    const pending = new ApiDocumentRepository().create({
      entityKind: 'VEHICLE',
      entityId: vehicleId,
      kind: 'REGISTRATION_CERTIFICATE',
      fileName: 'test.pdf',
      rawFile: new File(['test'], 'test.pdf', { type: 'application/pdf' }),
    } as never);
    const rejected = expect(pending).rejects.toMatchObject({
      backendCode: 'FLEET_SESSION_CHANGED',
    });
    await vi.waitFor(() => expect(upload).toHaveBeenCalledOnce());
    retireFleetRequests();
    finish({ ok: true, status: 200 });
    await rejected;
    expect(post).toHaveBeenCalledOnce();
    expect(post.mock.calls[0]?.[0]).toContain('document-upload-intents');
  });
  beforeEach(() => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      businessId,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses server-scoped documents and surfaces read failures', async () => {
    const repository = new ApiDocumentRepository();
    const get = vi.spyOn(httpClient, 'get').mockResolvedValueOnce([
      {
        id: documentId,
        entityId: vehicleId,
        kind: 'REGISTRATION_CERTIFICATE',
      },
    ]);
    const service = new DocumentService(repository as never);

    expect(
      (await service.listDocuments()).map((document) => document.id),
    ).toEqual([documentId]);
    expect(get).toHaveBeenCalledWith('/api/v1/documents', {
      params: { businessId },
    });

    get.mockRejectedValueOnce(new Error('API unavailable'));
    await expect(service.listDocuments()).rejects.toThrow('API unavailable');
  });

  it('requires a real upload and returns only the confirmed API document', async () => {
    const repository = new ApiDocumentRepository();
    const rawFile = new File(['pdf'], 'registration.pdf', {
      type: 'application/pdf',
    });
    const post = vi
      .spyOn(httpClient, 'post')
      .mockResolvedValueOnce({
        documentId,
        signedUploadUrl: 'https://storage.example/upload',
      })
      .mockResolvedValueOnce({
        id: documentId,
        entityId: vehicleId,
        kind: 'REGISTRATION_CERTIFICATE',
        status: 'PENDING_REVIEW',
      });
    const upload = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', upload);

    const created = await repository.create({
      entityKind: 'VEHICLE',
      entityId: vehicleId,
      kind: 'REGISTRATION_CERTIFICATE',
      fileName: rawFile.name,
      rawFile,
    } as never);
    expect(created.id).toBe(documentId);
    expect(created.verificationStatus).toBe('PENDING_REVIEW');
    expect(upload).toHaveBeenCalledWith('https://storage.example/upload', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/pdf' },
      body: rawFile,
    });
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][0]).toBe(
      `/api/v1/documents/${documentId}/complete`,
    );
  });

  it('does not report success when upload or completion fails', async () => {
    const repository = new ApiDocumentRepository();
    const rawFile = new File(['pdf'], 'registration.pdf', {
      type: 'application/pdf',
    });
    const post = vi.spyOn(httpClient, 'post').mockResolvedValue({
      documentId,
      signedUploadUrl: 'https://storage.example/upload',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );
    const data = {
      entityKind: 'VEHICLE',
      entityId: vehicleId,
      kind: 'REGISTRATION_CERTIFICATE',
      fileName: rawFile.name,
      rawFile,
    } as never;
    await expect(repository.create(data)).rejects.toThrow('HTTP 503');
    expect(post).toHaveBeenCalledTimes(1);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    );
    post
      .mockReset()
      .mockResolvedValueOnce({
        documentId,
        signedUploadUrl: 'https://storage.example/upload',
      })
      .mockRejectedValueOnce(new Error('completion failed'));
    await expect(repository.create(data)).rejects.toThrow('completion failed');
  });

  it('rejects local-only writes and propagates review failures', async () => {
    const repository = new ApiDocumentRepository();
    await expect(repository.create({ entityId: vehicleId })).rejects.toThrow(
      'file are required',
    );
    await expect(repository.delete(documentId)).rejects.toThrow(
      'unavailable in connected mode',
    );
    vi.spyOn(httpClient, 'patch').mockRejectedValue(new Error('review failed'));
    await expect(
      repository.updateVerificationStatus(documentId, 'VERIFIED'),
    ).rejects.toThrow('Only an independent VT Admin');
  });
});

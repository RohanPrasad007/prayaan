import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  newestVehicles,
  effectiveAvailability,
  matchingAssignments,
  documentExpired,
} from './model';
import {
  validateVehicleReadUrl,
  readVehicleFile,
} from './VehicleDocumentPreview';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import type { Vehicle, DriverAssignment, FleetDocument } from '@/models';
const vehicle = {
  id: 'v',
  registrationNumber: 'KA01AB1234',
  ownerBusinessId: 'business',
  status: 'AVAILABLE',
  createdAt: '',
} as Vehicle;
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('keeps unknown assignments unknown, reconciles active records, and ignores completed/reassigned history', () => {
  expect(effectiveAvailability(vehicle, null)).toBeNull();
  const assignments = [
    { id: 'a', status: 'ACKNOWLEDGED', vehicleId: 'v' },
  ] as DriverAssignment[];
  expect(effectiveAvailability(vehicle, assignments)).toBe('ON_ASSIGNMENT');
  expect(matchingAssignments(vehicle, assignments)).toHaveLength(1);
  assignments[0].status = 'REASSIGNED';
  expect(effectiveAvailability(vehicle, assignments)).toBe('AVAILABLE');
  expect(
    effectiveAvailability({ ...vehicle, status: 'MAINTENANCE' }, null),
  ).toBe('MAINTENANCE');
});
it('sorts newest records deterministically without inventing dates for legacy rows', () => {
  const newer = { ...vehicle, id: 'new', createdAt: '2026-12-14T00:00:00Z' },
    older = { ...vehicle, id: 'old', createdAt: '2026-12-12T00:00:00Z' };
  expect(newestVehicles([vehicle, older, newer]).map((v) => v.id)).toEqual([
    'new',
    'old',
    'v',
  ]);
});
it('handles date-only document expiry at the India calendar boundary without calling missing expiry valid', () => {
  const doc = {
    verificationStatus: 'MANUALLY_REVIEWED',
    expiresAt: '2026-12-14',
  } as FleetDocument;
  expect(documentExpired(doc, new Date('2026-12-14T17:59:00Z'))).toBe(false);
  expect(documentExpired(doc, new Date('2026-12-14T18:31:00Z'))).toBe(true);
  expect(documentExpired({ ...doc, expiresAt: null }, new Date())).toBe(false);
});
describe('private document reads', () => {
  it('rejects unrelated, insecure, credential-bearing or unsigned storage links', () => {
    for (const value of [
      'https://example.test/storage/v1/object/sign/x?token=a',
      'http://abc.supabase.co/storage/v1/object/sign/x?token=a',
      'https://user:pass@abc.supabase.co/storage/v1/object/sign/x?token=a',
      'https://abc.supabase.co/storage/v1/object/public/x',
    ])
      expect(() => validateVehicleReadUrl(value)).toThrow();
  });
  it('checks ticket identity and current scope before fetching a signed file', async () => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business',
    );
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      documentId: 'other',
      signedReadUrl: 'https://abc.supabase.co/storage/v1/object/sign/x?token=a',
      expiresInSeconds: 300,
    });
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(
      readVehicleFile(
        { id: 'doc' } as FleetDocument,
        'business',
        new AbortController().signal,
      ),
    ).rejects.toThrow('INVALID_DOCUMENT_TICKET');
    expect(fetcher).not.toHaveBeenCalled();
    vi.mocked(apiOwnerRepository.getActiveBusinessId).mockReturnValue('other');
    await expect(
      readVehicleFile(
        { id: 'doc' } as FleetDocument,
        'business',
        new AbortController().signal,
      ),
    ).rejects.toThrow('STALE_DOCUMENT_SCOPE');
  });
  it('validates downloaded bytes, omits credentials, disallows redirects and rejects mismatched HTML', async () => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business',
    );
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      documentId: 'doc',
      signedReadUrl: 'https://abc.supabase.co/storage/v1/object/sign/x?token=a',
      expiresInSeconds: 300,
    });
    const fetcher = vi.fn().mockResolvedValue(
      new Response('%PDF-1.4\ncontrolled\n%%EOF', {
        headers: { 'content-type': 'application/pdf' },
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    const read = await readVehicleFile(
      { id: 'doc' } as FleetDocument,
      'business',
      new AbortController().signal,
    );
    expect(read.mime).toBe('application/pdf');
    expect(fetcher.mock.calls[0][1]).toMatchObject({
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    });
    fetcher.mockResolvedValue(
      new Response('<html>private upstream detail</html>', {
        headers: { 'content-type': 'application/pdf' },
      }),
    );
    await expect(
      readVehicleFile(
        { id: 'doc' } as FleetDocument,
        'business',
        new AbortController().signal,
      ),
    ).rejects.toThrow();
  });
});

it('absence from a capped assignment response never establishes free capacity', () => {
  const capped = Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    vehicleId: 'other-' + i,
    vehicleRegistration: 'OTHER',
    status: 'ACKNOWLEDGED',
  })) as DriverAssignment[];
  expect(effectiveAvailability(vehicle, capped)).toBeNull();
  expect(effectiveAvailability(vehicle, capped.slice(0, 99))).toBe('AVAILABLE');
});

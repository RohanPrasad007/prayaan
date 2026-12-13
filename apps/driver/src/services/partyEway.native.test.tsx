import { documentBlockerMessage } from './documentBlockerMessage';
import { ewayStatus, loadTripEway, partyEvidenceUrl } from './partyEway';
import { mobileApi } from './api/apiClient';
jest.mock('./api/apiClient', () => ({ mobileApi: { get: jest.fn() } }));
const trip = '550e8400-e29b-41d4-a716-446655440001';
const bill = {
  id: 'bill',
  decision_version: 1,
  bill_number: '123456789012',
  invoice_reference: 'inv',
  issued_at: '2026-01-01',
  valid_until: '2099-01-01',
  vehicle_number: 'MH01AB1234',
  status: 'MANUALLY_REVIEWED',
};
const evidence = {
  decision: { applicability: 'REQUIRED' as const, version: 1 },
  bills: [bill],
};
beforeEach(() => {
  jest.clearAllMocks();
  (mobileApi.get as jest.Mock).mockImplementation(async (path: string) => {
    if (path === '/api/v1/driver/assignments')
      return [{ trip_id: trip, status: 'ACKNOWLEDGED' }];
    if (path === '/api/v1/trips/' + trip)
      return {
        id: trip,
        consignments: [{ id: 'consignment', public_ref: 'CON-1' }],
      };
    if (path === '/api/v1/driver/dashboard')
      return {
        driver: { manualReviewReady: true },
        activeAssignment: { trip_id: trip },
        displayVehicle: { registrationNumber: 'MH01AB1234' },
      };
    if (path.endsWith('/download'))
      return { signedReadUrl: 'https://private.test/evidence' };
    return evidence;
  });
});
it('distinguishes decision, supplied, reviewed, expired, cancelled and vehicle mismatch states', () => {
  expect(
    ewayStatus({ decision: { applicability: 'UNDECIDED' }, bills: [] }),
  ).toContain('EWAY_UNDECIDED');
  expect(ewayStatus({ ...evidence, bills: [] })).toContain('EWAY_REQUIRED');
  expect(
    ewayStatus({ ...evidence, bills: [{ ...bill, status: 'PARTY_SUPPLIED' }] }),
  ).toContain('independent manual review');
  expect(ewayStatus(evidence, 'MH01AB1234')).toContain('Manually reviewed');
  expect(ewayStatus(evidence, 'DL01AB1234')).toContain('EWAY_VEHICLE_MISMATCH');
  expect(
    ewayStatus({ ...evidence, bills: [{ ...bill, status: 'CANCELLED' }] }),
  ).toContain('cancelled');
  expect(
    ewayStatus({
      ...evidence,
      bills: [{ ...bill, valid_until: '2020-01-01' }],
    }),
  ).toContain('expired');
  expect(
    ewayStatus({
      ...evidence,
      decision: { applicability: 'REQUIRED', version: 2 },
    }),
  ).toContain('EWAY_REQUIRED');
  expect(
    ewayStatus({
      decision: { applicability: 'NOT_REQUIRED', reason: 'Exempt goods' },
      bills: [],
    }),
  ).toContain('Exempt goods');
});
it('loads all trip consignments and opens a fresh private link only after assignment authorization', async () => {
  expect((await loadTripEway(trip)).consignments[0].ref).toBe('CON-1');
  expect(await partyEvidenceUrl(trip, 'consignment', 'bill')).toBe(
    'https://private.test/evidence',
  );
  expect(mobileApi.get).toHaveBeenCalledWith(
    '/api/v1/consignments/consignment/eway/bill/download',
  );
});
it('does not fall back to cached evidence offline or allow an unassigned trip', async () => {
  await loadTripEway(trip);
  (mobileApi.get as jest.Mock).mockRejectedValue(new TypeError('Offline'));
  await expect(loadTripEway(trip)).rejects.toThrow('Offline');
  (mobileApi.get as jest.Mock).mockResolvedValue([]);
  await expect(loadTripEway(trip)).rejects.toThrow('not assigned');
});
it('refuses stale/cancelled evidence on open and exposes document gate guidance', async () => {
  (mobileApi.get as jest.Mock).mockImplementation(async (path: string) => {
    if (path === '/api/v1/driver/assignments')
      return [{ trip_id: trip, status: 'ACKNOWLEDGED' }];
    if (path.includes('/trips/'))
      return { id: trip, consignments: [{ id: 'consignment' }] };
    if (path.includes('/dashboard'))
      return { driver: { manualReviewReady: false } };
    return { ...evidence, bills: [{ ...bill, status: 'CANCELLED' }] };
  });
  await expect(partyEvidenceUrl(trip, 'consignment', 'bill')).rejects.toThrow(
    'changed, expired',
  );
  expect(
    documentBlockerMessage('MANUAL_DOCUMENT_REVIEW_REQUIRED', 'fallback'),
  ).toContain('independent manual review');
});

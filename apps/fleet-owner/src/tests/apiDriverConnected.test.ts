import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiDriverRepository } from '@/api/repositories/apiDriver.repository';
import { ApiError } from '@/api/client/apiError';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';

const repository = new ApiDriverRepository();

afterEach(() => vi.restoreAllMocks());

describe('connected fleet driver repository', () => {
  it('does not turn a failed profile PATCH into local success', async () => {
    const failure = new Error('API unavailable');
    vi.spyOn(httpClient, 'patch').mockRejectedValue(failure);
    const get = vi.spyOn(httpClient, 'get');

    await expect(
      repository.update('driver-1', { fullName: 'New Name' }),
    ).rejects.toBe(failure);
    expect(get).not.toHaveBeenCalled();
  });

  it('returns the confirmed driver and rejects an invalid response', async () => {
    const patch = vi
      .spyOn(httpClient, 'patch')
      .mockResolvedValueOnce({
        id: 'driver-1',
        full_name: 'New Name',
        phone_e164: '+919876543210',
      })
      .mockResolvedValueOnce({ id: 'another-driver' });

    await expect(
      repository.update('driver-1', { fullName: ' New Name ' }),
    ).resolves.toMatchObject({
      id: 'driver-1',
      fullName: 'New Name',
    });
    expect(patch).toHaveBeenCalledWith('/api/v1/drivers/driver-1', {
      fullName: 'New Name',
    });
    await expect(
      repository.update('driver-1', { fullName: 'New Name' }),
    ).rejects.toThrow('Invalid driver update response');
  });

  it('rejects operational and KYC edits without a matching API mutation', async () => {
    const patch = vi.spyOn(httpClient, 'patch');
    await expect(
      repository.updateStatus('driver-1', 'OFF_DUTY'),
    ).rejects.toThrow('unavailable in connected mode');
    await expect(
      repository.updateKycStatus('driver-1', 'VERIFIED'),
    ).rejects.toThrow('unavailable in connected mode');
    await expect(
      repository.update('driver-1', { associatedVehicleId: 'vehicle-1' }),
    ).rejects.toThrow('unavailable in connected mode');
    expect(patch).not.toHaveBeenCalled();
  });

  it('parses the actual KYC documents envelope and propagates read failures', async () => {
    const get = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValueOnce({
        driverId: 'driver-1',
        documents: [
          { assetId: 'asset-1', signedReadUrl: 'https://example.test/image' },
        ],
      })
      .mockRejectedValueOnce(new Error('storage unavailable'));

    await expect(
      repository.getDriverKycDocuments('driver-1'),
    ).resolves.toMatchObject([{ assetId: 'asset-1' }]);
    await expect(repository.getDriverKycDocuments('driver-1')).rejects.toThrow(
      'storage unavailable',
    );
    expect(get).toHaveBeenCalledWith('/api/v1/drivers/driver-1/kyc-documents');
  });

  it('retains the distinction between demo KYC and verified identity', async () => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    vi.spyOn(httpClient, 'get').mockResolvedValue({
      id: 'driver-1',
      owner_business_id: 'business-1',
      kyc_status: 'DEMO',
    });
    await expect(repository.getById('driver-1')).resolves.toMatchObject({
      kycStatus: 'PENDING_REVIEW',
      kycIsSimulated: true,
    });
  });

  it('propagates a driver detail outage while allowing public-ref lookup after 404', async () => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    const get = vi
      .spyOn(httpClient, 'get')
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new ApiError({ status: 404, message: 'Missing' }))
      .mockResolvedValueOnce([
        { id: 'driver-1', public_ref: 'DRV-001', full_name: 'Driver One' },
      ]);

    await expect(repository.getById('driver-1')).rejects.toThrow('offline');
    await expect(repository.getById('DRV-001')).resolves.toMatchObject({
      id: 'driver-1',
    });
    expect(get).toHaveBeenCalledTimes(3);
  });
});

it('rejects foreign, wrong-identity and late-scope driver reads', async () => {
  const scope = vi
    .spyOn(apiOwnerRepository, 'getActiveBusinessId')
    .mockReturnValue('business-1');
  const get = vi
    .spyOn(httpClient, 'get')
    .mockResolvedValueOnce({ id: 'driver-1', owner_business_id: 'foreign' })
    .mockResolvedValueOnce({ id: 'other', owner_business_id: 'business-1' })
    .mockResolvedValueOnce([{ id: 'driver-1', owner_business_id: 'foreign' }]);
  await expect(repository.getById('driver-1')).rejects.toThrow(
    'identity or business',
  );
  await expect(repository.getById('driver-1')).rejects.toThrow(
    'identity or business',
  );
  await expect(repository.getAll()).rejects.toThrow('scope');
  get.mockImplementationOnce(async () => {
    scope.mockReturnValue('business-2');
    return [] as never;
  });
  await expect(repository.getAll()).rejects.toThrow('business changed');
});

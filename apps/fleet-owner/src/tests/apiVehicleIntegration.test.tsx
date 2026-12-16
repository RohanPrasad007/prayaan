import { readyFleetFixture } from './fixtures/fleet-identity';
import { STORAGE_KEYS } from '@/data';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { localStore } from '@/data';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpClient } from '@/api/client/httpClient';
import { apiVehicleRepository } from '@/api/repositories/apiVehicle.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { vehicleService } from '@/services/vehicle.service';
import { VehicleDetailPage } from '@/app/(portal)/vehicles/[id]/view';
import { VehiclesPage } from '@/app/(portal)/vehicles/view';
import { AddVehiclePage } from '@/app/(portal)/vehicles/add/view';
import { AuthProvider } from '@/context/AuthContext';
import { ApiError } from '@/api/client/apiError';
import { ValidationError } from '@/repositories/errors';

const VehiclesPageWithQuery = () => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <VehiclesPage />
  </QueryClientProvider>
);

describe('Step 4: Fleet Vehicles Management API Integration', () => {
  let originalFetch: typeof global.fetch;

  beforeEach(async () => {
    originalFetch = global.fetch;
    localStorage.clear();
    localStore.clear();
    vi.restoreAllMocks();

    // Authenticate demo session
    localStore.set(STORAGE_KEYS.AUTH_SESSION, {
      fleetContext: readyFleetFixture(),
      userId: 'user-001',
      phone: '+919823044812',
      email: 'owner@prayaan.in',
      token: 'token-test',
      active: true,
      signedInAt: new Date().toISOString(),
      user: {
        userId: 'user-001',
        email: 'owner@prayaan.in',
        businesses: [
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            kind: 'FLEET_OWNER',
            capabilities: ['FLEET_OPERATOR'],
          },
        ],
      },
    });
    const validUuid = '550e8400-e29b-41d4-a716-446655440000';
    const currentSession = localStore.get<any>(STORAGE_KEYS.AUTH_SESSION, null);
    if (currentSession) {
      currentSession.user = {
        userId: 'user-001',
        email: currentSession.email || 'owner@vt.in',
        businesses: [
          {
            id: validUuid,
            kind: 'FLEET_OWNER',
            capabilities: ['FLEET_OPERATOR'],
          },
        ],
      };
      localStore.set(STORAGE_KEYS.AUTH_SESSION, currentSession);
    }
    apiOwnerRepository.setActiveBusinessId(validUuid);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // 1 & 2: Fetching vehicles with active business ID and query parameter
  it('1 & 2. fetches vehicles using active business ID and sends correct GET query parameter', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValueOnce([
      {
        id: 'veh-uuid-001',
        registration_number: 'OD-02-AB-4471',
        payload_capacity_kg: 19000,
        volumetric_capacity_m3: 58,
        body_type: 'CLOSED_CONTAINER',
        status: 'AVAILABLE',
        verification_status: 'VERIFIED',
      },
    ]);

    const activeBizId = apiOwnerRepository.getActiveBusinessId();
    expect(activeBizId).toBeTruthy();

    const vehicles = await apiVehicleRepository.getAll();

    expect(getSpy).toHaveBeenCalledWith('/api/v1/vehicles', {
      params: { businessId: activeBizId },
    });
    expect(vehicles).toHaveLength(1);
    expect(vehicles[0].id).toBe('veh-uuid-001');
    expect(vehicles[0].registrationNumber).toBe('OD-02-AB-4471');
  });

  // 3: Missing active business ID handling
  it('3. safely handles missing active business ID by rejecting or throwing error', async () => {
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValueOnce('');

    await expect(apiVehicleRepository.getAll()).rejects.toThrow(
      ValidationError,
    );
  });

  // 4: Mapping backend vehicle data through mapVehicleFromDb
  it('4. maps backend snake_case vehicle data accurately into domain model', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValueOnce([
      {
        id: 'veh-uuid-101',
        public_ref: 'VEH-101',
        registration_number: 'OD-05-R-7730',
        owner_business_id: apiOwnerRepository.getActiveBusinessId(),
        body_type: 'CLOSED_CONTAINER',
        category_name: '32 ft SXL · closed',
        make_model: 'Tata Signa 3523.TK',
        payload_capacity_kg: 19000,
        volumetric_capacity_m3: 40,
        package_capacity: 450,
        status: 'AVAILABLE',
        verification_status: 'VERIFIED',
        associated_driver_id: 'driver-001',
        associated_driver_name: 'Pradeep Sahu',
      },
    ]);

    const vehicles = await apiVehicleRepository.getAll();
    const v = vehicles[0];

    expect(v.id).toBe('veh-uuid-101');
    expect(v.publicRef).toBe('VEH-101');
    expect(v.registrationNumber).toBe('OD-05-R-7730');
    expect(v.bodyType).toBe('CLOSED_CONTAINER');
    expect(v.capacity.payloadKg).toBe(19000);
    expect(v.capacity.payloadTonnes).toBe(19);
    expect(v.capacity.volumeM3).toBe(40);
    expect(v.capacity.packageCapacity).toBe(450);
    expect(v.status).toBe('AVAILABLE');
    expect(v.verificationStatus).toBe('VERIFIED');
    expect(v.associatedDriverName).toBe('Pradeep Sahu');
  });

  // 5: Fetching a vehicle by ID using documented contract
  it('5. fetches vehicle by ID or registration number from the fleet list', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValue([
      {
        id: 'uuid-4471',
        registration_number: 'OD-02-AB-4471',
        payload_capacity_kg: 19000,
        volumetric_capacity_m3: 58,
        status: 'AVAILABLE',
        verification_status: 'VERIFIED',
      },
      {
        id: 'uuid-7730',
        registration_number: 'OD-05-R-7730',
        payload_capacity_kg: 19000,
        volumetric_capacity_m3: 40,
        status: 'AVAILABLE',
        verification_status: 'VERIFIED',
      },
    ]);

    // Lookup by UUID
    const byId = await apiVehicleRepository.getById('uuid-4471');
    expect(byId).not.toBeNull();
    expect(byId?.registrationNumber).toBe('OD-02-AB-4471');

    // Lookup by Registration
    const byReg = await apiVehicleRepository.getById('OD-05-R-7730');
    expect(byReg).not.toBeNull();
    expect(byReg?.id).toBe('uuid-7730');

    // Non-existent lookup
    const notFound = await apiVehicleRepository.getById('NON-EXISTENT');
    expect(notFound).toBeNull();
  });

  // 6 & 7: Creating a vehicle with exact request body and active business ID
  it('6 & 7. creates vehicle using active business ID as ownerBusinessId and sends the required measured capacity fields', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'uuid-new-truck',
      registration_number: 'OD-02-EF-5521',
      body_type: 'CLOSED_CONTAINER',
      payload_capacity_kg: 19000,
      volumetric_capacity_m3: 58,
      package_capacity: 450,
      status: 'AVAILABLE',
      verification_status: 'UPLOADED_AWAITING_REVIEW',
    });

    const activeBizId = apiOwnerRepository.getActiveBusinessId();

    const created = await apiVehicleRepository.create({
      registrationNumber: 'OD-02-EF-5521',
      maxCargoLengthM: 5.5,
      bodyType: 'CLOSED_CONTAINER',
      capacity: {
        payloadKg: 19000,
        payloadTonnes: 19.0,
        volumeM3: 58,
        packageCapacity: 450,
      },
    });

    expect(postSpy).toHaveBeenCalledWith('/api/v1/vehicles', {
      ownerBusinessId: activeBizId,
      registrationNumber: 'OD-02-EF-5521',
      maxCargoLengthM: 5.5,
      bodyType: 'CLOSED_CONTAINER',
      payloadKg: 19000,
      volumeM3: 58,
      packageCapacity: 450,
    });

    expect(created.id).toBe('uuid-new-truck');
    expect(created.registrationNumber).toBe('OD-02-EF-5521');
  });

  // 8: Triggering demo verification with correct vehicle ID
  it('8. blocks the retired Vehicle self-approval adapter without making a request', async () => {
    const post = vi.spyOn(httpClient, 'post');
    await expect(
      apiVehicleRepository.triggerDemoVerification('vehicle-1'),
    ).rejects.toThrow('Only an independent VT Admin');
    expect(post).not.toHaveBeenCalled();
  });

  // 9: Updating frontend state after successful demo verification in UI
  it('9. shows pending Admin verification without owner approval actions', async () => {
    const vehicleId = '550e8400-e29b-41d4-a716-446655440000';
    vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
      const result =
        path === '/api/v1/documents'
          ? [
              {
                id: 'doc-rc',
                entity_id: vehicleId,
                document_type: 'REGISTRATION_CERTIFICATE',
                file_name: 'rc.png',
                status: 'PENDING_REVIEW',
              },
            ]
          : [
              {
                id: vehicleId,
                registration_number: 'OD-15-K-2208',
                body_type: 'OPEN',
                payload_capacity_kg: 12000,
                volumetric_capacity_m3: 36,
                status: 'AVAILABLE',
                verification_status: 'PENDING',
              },
            ];
      if (path === '/api/v1/vehicles')
        return result.map((row) => ({
          ...row,
          owner_business_id: apiOwnerRepository.getActiveBusinessId(),
        }));
      return path.startsWith('/api/v1/vehicles/')
        ? {
            ...result[0],
            owner_business_id: apiOwnerRepository.getActiveBusinessId(),
          }
        : result;
    });
    const post = vi.spyOn(httpClient, 'post'),
      patch = vi.spyOn(httpClient, 'patch');
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/vehicles/OD-15-K-2208']}>
          <Routes>
            <Route path="/vehicles/:id" element={<VehicleDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(
        screen.getAllByText(/Pending Admin Verification/).length,
      ).toBeGreaterThan(0),
    );
    expect(
      screen.queryByTestId('demo-verify-vehicle-btn'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('DEMO APPROVE')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(patch).not.toHaveBeenCalled();
  });

  it('keeps legacy DEMO vehicles pending instead of showing verified', async () => {
    const vehicleId = '550e8400-e29b-41d4-a716-446655440000';
    vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
      const result =
        path === '/api/v1/documents'
          ? [
              {
                id: 'doc-rc',
                entity_id: vehicleId,
                document_type: 'REGISTRATION_CERTIFICATE',
                file_name: 'rc.png',
                status: 'PENDING_REVIEW',
              },
            ]
          : [
              {
                id: vehicleId,
                registration_number: 'OD-15-K-2208',
                body_type: 'OPEN',
                payload_capacity_kg: 12000,
                volumetric_capacity_m3: 36,
                status: 'AVAILABLE',
                verification_status: 'DEMO',
              },
            ];
      if (path === '/api/v1/vehicles')
        return result.map((row) => ({
          ...row,
          owner_business_id: apiOwnerRepository.getActiveBusinessId(),
        }));
      return path.startsWith('/api/v1/vehicles/')
        ? {
            ...result[0],
            owner_business_id: apiOwnerRepository.getActiveBusinessId(),
          }
        : result;
    });
    const post = vi.spyOn(httpClient, 'post'),
      patch = vi.spyOn(httpClient, 'patch');
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/vehicles/OD-15-K-2208']}>
          <Routes>
            <Route path="/vehicles/:id" element={<VehicleDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(
        screen.getAllByText(/Pending Admin Verification/).length,
      ).toBeGreaterThan(0),
    );
    expect(
      screen.queryByTestId('demo-verify-vehicle-btn'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('DEMO APPROVE')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(patch).not.toHaveBeenCalled();
  });

  // 10: API errors, duplicate registration, and malformed responses
  it('10. handles duplicate registration conflict (409) and API errors gracefully', async () => {
    // Preliminary check returns empty fleet, backend post returns 409
    vi.spyOn(httpClient, 'get').mockResolvedValueOnce([]);
    vi.spyOn(httpClient, 'post').mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'BUSINESS_CONFLICT',
        message: 'Vehicle with registration OD-02-AB-4471 already exists.',
      }),
    );

    const feedback = await vehicleService.safeRegisterVehicle({
      registrationNumber: 'OD-02-AB-4471',
      maxCargoLengthM: 5.5,
      capacity: { payloadKg: 19000, payloadTonnes: 19, volumeM3: 58 },
    });

    expect(feedback.success).toBe(false);
    expect(feedback.message).toContain('already exists');
    expect(feedback.code).toBe('BUSINESS_CONFLICT');

    // 500 Network failure
    vi.spyOn(httpClient, 'get').mockRejectedValueOnce(
      new ApiError({
        status: 500,
        code: 'SERVER_ERROR',
        message: 'Internal Database Error',
      }),
    );

    await expect(apiVehicleRepository.getAll()).rejects.toThrow();

    // Malformed null response
    vi.spyOn(httpClient, 'get').mockResolvedValueOnce(null as any);
    await expect(apiVehicleRepository.getAll()).rejects.toThrow(
      'Invalid vehicle list response.',
    );
  });

  // 12: Existing vehicle management UI workflows remain functional
  it('12. vehicle listing and creation pages render and function cleanly', async () => {
    vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
      if (path === '/api/v1/vehicles') return [];
      if (path === '/api/v1/subscriptions/current') {
        return { id: 'sub-1', status: 'ACTIVE', hasActiveSubscription: true };
      }
      return [];
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/vehicles']}>
          <Routes>
            <Route path="/vehicles" element={<VehiclesPageWithQuery />} />
            <Route
              path="/vehicles/new"
              element={
                <QueryClientProvider
                  client={
                    new QueryClient({
                      defaultOptions: { queries: { retry: false } },
                    })
                  }
                >
                  <AddVehiclePage />
                </QueryClientProvider>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('vehicles-page')).toBeInTheDocument();
    });
    expect(screen.getByText(/FLEET VEHICLES/i)).toBeInTheDocument();
    expect(screen.getByTestId('add-vehicle-btn')).toBeInTheDocument();
  });

  it('13. preserves required document upload links without any self-review action', async () => {
    const vehicleId = '550e8400-e29b-41d4-a716-446655440000';
    vi.spyOn(httpClient, 'get').mockImplementation(async (path) => {
      const result =
        path === '/api/v1/documents'
          ? []
          : [
              {
                id: vehicleId,
                registration_number: 'OD-15-K-2208',
                body_type: 'OPEN',
                payload_capacity_kg: 12000,
                volumetric_capacity_m3: 36,
                status: 'AVAILABLE',
                verification_status: 'UNVERIFIED',
              },
            ];
      if (path === '/api/v1/vehicles')
        return result.map((row) => ({
          ...row,
          owner_business_id: apiOwnerRepository.getActiveBusinessId(),
        }));
      return path.startsWith('/api/v1/vehicles/')
        ? {
            ...result[0],
            owner_business_id: apiOwnerRepository.getActiveBusinessId(),
          }
        : result;
    });
    const post = vi.spyOn(httpClient, 'post'),
      patch = vi.spyOn(httpClient, 'patch');
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/vehicles/OD-15-K-2208']}>
          <Routes>
            <Route path="/vehicles/:id" element={<VehicleDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(
        screen.getAllByText(/Pending Admin Verification/).length,
      ).toBeGreaterThan(0),
    );
    expect(
      screen.queryByTestId('demo-verify-vehicle-btn'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('DEMO APPROVE')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(patch).not.toHaveBeenCalled();
    expect(
      screen.getByTestId('upload-required-doc-REGISTRATION_CERTIFICATE'),
    ).toBeInTheDocument();
  });
});

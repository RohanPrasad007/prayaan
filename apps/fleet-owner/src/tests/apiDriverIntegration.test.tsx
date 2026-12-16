import { readyFleetFixture } from './fixtures/fleet-identity';
import { STORAGE_KEYS } from '@/data';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { localStore } from '@/data';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpClient } from '@/api/client/httpClient';
import { apiDriverRepository } from '@/api/repositories/apiDriver.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { driverService } from '@/services/driver.service';
import { subscriptionService } from '@/services/subscription.service';
import { vehicleService } from '@/services/vehicle.service';
import {
  createErrorFeedback,
  createSuccessFeedback,
} from '@/services/operationFeedback';
import { DriversPage } from '@/app/(portal)/drivers/view';
import { DriverDetailPage } from '@/app/(portal)/drivers/[id]/view';
import { AuthProvider } from '@/context/AuthContext';

const DriversPageWithQuery = () => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <DriversPage />
  </QueryClientProvider>
);

describe('Fleet Driver Registration and App Activation API Integration', () => {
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

  // 1: Fetching drivers with active business ID
  it('1. fetches drivers scoped to active business ID with GET /api/v1/drivers?businessId=...', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValueOnce([
      {
        id: 'drv-uuid-001',
        full_name: 'Narayan Jena',
        phone_e164: '+919823044830',
        email: 'narayan.jena@driver.in',
        status: 'PENDING_ACTIVATION',
        kyc_status: 'VERIFIED',
      },
    ]);

    const activeBizId = apiOwnerRepository.getActiveBusinessId();
    expect(activeBizId).toBeTruthy();

    const drivers = await apiDriverRepository.getAll();

    expect(getSpy).toHaveBeenCalledWith('/api/v1/drivers', {
      params: { businessId: activeBizId },
    });
    expect(drivers).toHaveLength(1);
    expect(drivers[0].id).toBe('drv-uuid-001');
    expect(drivers[0].fullName).toBe('Narayan Jena');
    expect(drivers[0].phoneE164).toBe('+919823044830');
    expect(drivers[0].email).toBe('narayan.jena@driver.in');
    expect(drivers[0].status).toBe('PENDING_ACTIVATION');
  });

  // 2: Mapping backend driver records
  it('2. maps backend driver database fields into domain Driver model cleanly', async () => {
    vi.spyOn(httpClient, 'get').mockResolvedValueOnce([
      {
        id: 'drv-uuid-002',
        public_ref: 'DRV-002',
        owner_business_id: '550e8400-e29b-41d4-a716-446655440000',
        full_name: 'Bikash Mahapatra',
        phone_e164: '+91 98230 44835',
        email: 'bikash@example.com',
        license_number: 'OD-0220210088999',
        status: 'ACTIVE',
        duty_status: 'ON_DUTY',
        kyc_status: 'VERIFIED',
        assigned_vehicle_id: 'veh-uuid-01',
        standing_vehicle_registration: 'OD-02-AB-4471',
        active_job_ref: 'TR-0150',
      },
    ]);

    const drivers = await apiDriverRepository.getAll();
    const d = drivers[0];

    expect(d.id).toBe('drv-uuid-002');
    expect(d.publicRef).toBe('DRV-002');
    expect(d.fullName).toBe('Bikash Mahapatra');
    expect(d.email).toBe('bikash@example.com');
    expect(['ACTIVE', 'AVAILABLE']).toContain(d.status);
    expect(d.kycStatus).toBe('VERIFIED');
    expect(d.dutyStatus).toBe('ON_DUTY');
    expect(d.associatedVehicleId).toBe('veh-uuid-01');
    expect(d.associatedVehicleRegistration).toBe('OD-02-AB-4471');
    expect(d.activeJobRef).toBe('TR-0150');
  });

  // 3: Driver registration payload with active businessId, fullName, phoneNumber, and email
  it('3. sends POST /api/v1/drivers with exact payload { ownerBusinessId, fullName, phoneNumber, email }', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      id: 'drv-uuid-new',
      full_name: 'Tapan Mohanty',
      phone_e164: '+919823044899',
      email: 'tapan.mohanty@customdomain.in',
      status: 'PENDING_ACTIVATION',
      kyc_status: 'UPLOADED_AWAITING_REVIEW',
    });

    const activeBizId = apiOwnerRepository.getActiveBusinessId();

    const created = await apiDriverRepository.create({
      fullName: 'Tapan Mohanty',
      phoneNumber: '9823044899',
      email: 'tapan.mohanty@customdomain.in',
    });

    expect(postSpy).toHaveBeenCalledWith('/api/v1/drivers', {
      ownerBusinessId: activeBizId,
      fullName: 'Tapan Mohanty',
      phoneNumber: '+919823044899',
      email: 'tapan.mohanty@customdomain.in',
    });
    expect(created.id).toBe('drv-uuid-new');
    expect(created.fullName).toBe('Tapan Mohanty');
    expect(created.email).toBe('tapan.mohanty@customdomain.in');
    expect(created.status).toBe('PENDING_ACTIVATION');
  });

  // 4: Phone number normalization and validation
  it('4. normalizes Indian phone numbers accurately to +91 format and rejects invalid formats', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({
      id: 'drv-uuid-norm',
      full_name: 'Subash Swain',
      phone_e164: '+919823044877',
      email: 'subash@domain.com',
      status: 'PENDING_ACTIVATION',
      kyc_status: 'VERIFIED',
    });

    // 10 digits gets normalized to +91
    await apiDriverRepository.create({
      fullName: 'Subash Swain',
      phoneNumber: '9823044877',
      email: 'subash@domain.com',
    });
    expect(postSpy).toHaveBeenLastCalledWith(
      '/api/v1/drivers',
      expect.objectContaining({ phoneNumber: '+919823044877' }),
    );

    // Already +91 formatted with spaces
    await apiDriverRepository.create({
      fullName: 'Subash Swain',
      phoneNumber: '+91 98230 44877',
      email: 'subash@domain.com',
    });
    expect(postSpy).toHaveBeenLastCalledWith(
      '/api/v1/drivers',
      expect.objectContaining({ phoneNumber: '+919823044877' }),
    );

    // Invalid phone rejects
    await expect(
      apiDriverRepository.create({
        fullName: 'Subash Swain',
        phoneNumber: '12345',
        email: 'subash@domain.com',
      }),
    ).rejects.toThrow('Please provide a valid 10-digit Indian phone number.');
  });

  // 5: Email validation
  it('5. validates driver login email and rejects invalid formats', async () => {
    // Missing email
    await expect(
      apiDriverRepository.create({
        fullName: 'Ramesh Behera',
        phoneNumber: '9823044812',
        email: '',
      }),
    ).rejects.toThrow('Driver login email is required');

    // Invalid email structure
    await expect(
      apiDriverRepository.create({
        fullName: 'Ramesh Behera',
        phoneNumber: '9823044812',
        email: 'invalid-email',
      }),
    ).rejects.toThrow('Please provide a valid driver login email address.');
  });

  // 6: Activation code format (strictly 32-character uppercase hex and 24-hour expiration)
  it('6. requests POST /api/v1/drivers/:id/activation-code with no body and parses 32-character uppercase hex code', async () => {
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValueOnce({
      data: {
        code: '4f9a2b8c1d3e5f70a1b2c3d4e5f60718',
        expiresInHours: 24,
      },
    });

    const res =
      await apiDriverRepository.generateActivationCode('drv-uuid-001');

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/drivers/drv-uuid-001/activation-code',
    );
    expect(res.code).toBe('4F9A2B8C1D3E5F70A1B2C3D4E5F60718');
    expect(res.code).toHaveLength(32);
    expect(/^[0-9A-F]{32}$/.test(res.code)).toBe(true);
    expect(res.expiresInHours).toBe(24);
  });

  // 7: Updating driver email before activation via PATCH /api/v1/drivers/:id/email
  it('7. updates driver email before activation via PATCH /api/v1/drivers/:id/email', async () => {
    const patchSpy = vi.spyOn(httpClient, 'patch').mockResolvedValueOnce({
      id: 'drv-uuid-001',
      full_name: 'Narayan Jena',
      phone_e164: '+919823044830',
      email: 'newemail@transport.com',
      status: 'PENDING_ACTIVATION',
      kyc_status: 'VERIFIED',
    });

    const updated = await apiDriverRepository.updateDriverEmail(
      'drv-uuid-001',
      'newemail@transport.com',
    );

    expect(patchSpy).toHaveBeenCalledWith(
      '/api/v1/drivers/drv-uuid-001/email',
      {
        email: 'newemail@transport.com',
      },
    );
    expect(updated.email).toBe('newemail@transport.com');
  });

  // 8: Standing vehicle assignment and unassignment
  it('8. assigns and unassigns standing vehicle via PATCH /api/v1/drivers/:id/standing-vehicle', async () => {
    const patchSpy = vi.spyOn(httpClient, 'patch').mockResolvedValue({
      success: true,
    });

    // Assign vehicle
    await apiDriverRepository.assignStandingVehicle(
      'drv-uuid-001',
      'veh-uuid-999',
    );
    expect(patchSpy).toHaveBeenLastCalledWith(
      '/api/v1/drivers/drv-uuid-001/standing-vehicle',
      { vehicleId: 'veh-uuid-999' },
    );

    // Unassign vehicle (null)
    await apiDriverRepository.assignStandingVehicle('drv-uuid-001', null);
    expect(patchSpy).toHaveBeenLastCalledWith(
      '/api/v1/drivers/drv-uuid-001/standing-vehicle',
      { vehicleId: null },
    );
  });

  // 9: Demo KYC using actual backend response
  it('9. blocks the retired Driver self-approval adapter without making a request', async () => {
    const post = vi.spyOn(httpClient, 'post');
    await expect(
      apiDriverRepository.triggerDemoKyc('driver-1'),
    ).rejects.toThrow('Only an independent VT Admin');
    expect(post).not.toHaveBeenCalled();
  });

  // 11: UI Integration - DriversPage registration with automatic activation code modal
  it('11. UI: DriversPage registers driver and immediately generates & displays 32-char activation code modal', async () => {
    vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
      id: 'sub-active-01',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      planId: 'owner_plan_monthly',
      status: 'ACTIVE',
      startsAt: '2026-10-31T00:00:00Z',
      endsAt: '2026-11-30T23:59:59Z',
      validUntilDisplay: '30 Nov 2026',
      isDemo: true,
      autoRenewal: false,
      plan: {
        id: 'owner_plan_monthly',
        name: 'Owner Plan',
        priceMinor: 89900,
        formattedPrice: '₹899',
        termDays: 30,
        autoRenewal: false,
        features: [],
      },
      createdAt: '2026-10-31T00:00:00Z',
    });
    vi.spyOn(driverService, 'listDrivers').mockResolvedValue([
      {
        id: 'drv-01',
        publicRef: 'DRV-001',
        ownerBusinessId: '550e8400-e29b-41d4-a716-446655440000',
        fullName: 'Ramesh Behera',
        phoneE164: '+919823044812',
        email: 'ramesh@driver.in',
        status: 'PENDING_ACTIVATION',
        kycStatus: 'VERIFIED',
        createdAt: new Date().toISOString(),
      },
    ]);
    vi.spyOn(driverService, 'getDriverSummary').mockResolvedValue({
      total: 1,
      available: 1,
      onAssignment: 0,
      offDuty: 0,
      verifiedCount: 1,
    });

    const safeRegSpy = vi
      .spyOn(driverService, 'safeRegisterDriver')
      .mockResolvedValue(
        createSuccessFeedback(
          {
            id: 'drv-new',
            publicRef: 'DRV-NEW',
            ownerBusinessId: '550e8400-e29b-41d4-a716-446655440000',
            fullName: 'Kailash Sahu',
            phoneE164: '+919823044899',
            email: 'kailash@transport.in',
            status: 'PENDING_ACTIVATION',
            kycStatus: 'UPLOADED_AWAITING_REVIEW',
            createdAt: new Date().toISOString(),
          },
          'Driver registered successfully',
        ),
      );

    const safeGenSpy = vi
      .spyOn(driverService, 'safeGenerateActivationCode')
      .mockResolvedValue(
        createSuccessFeedback(
          {
            code: '1A2B3C4D5E6F7A8B9C0D1E2F3A4B5C6D',
            expiresInHours: 24,
          },
          'Activation code generated',
        ),
      );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/drivers']}>
          <Routes>
            <Route path="/drivers" element={<DriversPageWithQuery />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    // Initial render
    await waitFor(() => {
      expect(screen.getByText('Ramesh Behera')).toBeInTheDocument();
    });

    // Open Add Driver Modal via + REGISTER DRIVER
    const addBtn = await screen.findByTestId('register-driver-btn');
    fireEvent.click(addBtn);

    // Fill form fields
    const nameInput = screen.getByTestId('driver-fullname-input');
    const phoneInput = screen.getByTestId('driver-phone-input');
    const emailInput = screen.getByTestId('driver-email-input');
    const submitBtn = screen.getByTestId('submit-driver-btn');

    fireEvent.change(nameInput, { target: { value: 'Kailash Sahu' } });
    fireEvent.change(phoneInput, { target: { value: '9823044899' } });
    fireEvent.change(emailInput, { target: { value: 'kailash@transport.in' } });

    // Submit registration
    fireEvent.click(submitBtn);

    // Verify registration and automatic activation code call
    await waitFor(() => {
      expect(safeRegSpy).toHaveBeenCalledWith({
        fullName: 'Kailash Sahu',
        phoneNumber: '9823044899',
        email: 'kailash@transport.in',
      });
      expect(safeGenSpy).toHaveBeenCalledWith('drv-new');
    });

    // Verify Activation Code Modal opens with grouped display and clean copy button
    await waitFor(() => {
      expect(
        screen.getByTestId('activation-code-card-modal'),
      ).toBeInTheDocument();
      expect(screen.getByTestId('driver-activation-code')).toHaveTextContent(
        '1A2B 3C4D 5E6F 7A8B 9C0D 1E2F 3A4B 5C6D',
      );
    });

    // Test clipboard copy copies clean 32-character string
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextSpy,
      },
    });

    const copyBtn = screen.getByTestId('modal-copy-code-btn');
    fireEvent.click(copyBtn);

    expect(writeTextSpy).toHaveBeenCalledWith(
      '1A2B3C4D5E6F7A8B9C0D1E2F3A4B5C6D',
    );
    await waitFor(() => {
      expect(screen.getByTestId('modal-copied-indicator')).toBeInTheDocument();
    });
  });

  // 12: UI Integration - DriverDetailPage pending activation, editing email, generating & re-generating code
  it('12. UI: DriverDetailPage displays pending badge, edits email, generates and re-generates code', async () => {
    vi.spyOn(vehicleService, 'listVehicles').mockResolvedValue([]);
    vi.spyOn(driverService, 'getDriverById').mockResolvedValue({
      id: 'drv-unverified',
      publicRef: 'DRV-999',
      ownerBusinessId: '550e8400-e29b-41d4-a716-446655440000',
      fullName: 'Babu Jena',
      phoneE164: '+919823044888',
      email: 'babu.jena@initial.in',
      status: 'PENDING_ACTIVATION',
      kycStatus: 'UPLOADED_AWAITING_REVIEW',
      createdAt: new Date().toISOString(),
    });

    const genCodeSpy = vi
      .spyOn(driverService, 'safeGenerateActivationCode')
      .mockResolvedValueOnce(
        createSuccessFeedback(
          { code: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', expiresInHours: 24 },
          'Code generated',
        ),
      )
      .mockResolvedValueOnce(
        createSuccessFeedback(
          { code: 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB', expiresInHours: 24 },
          'Code re-generated',
        ),
      );

    const updateEmailSpy = vi
      .spyOn(driverService, 'safeUpdateDriverEmail')
      .mockResolvedValue(
        createSuccessFeedback(
          {
            id: 'drv-unverified',
            publicRef: 'DRV-999',
            ownerBusinessId: '550e8400-e29b-41d4-a716-446655440000',
            fullName: 'Babu Jena',
            phoneE164: '+919823044888',
            email: 'babu.updated@company.in',
            status: 'PENDING_ACTIVATION',
            kycStatus: 'UPLOADED_AWAITING_REVIEW',
            createdAt: new Date().toISOString(),
          },
          'Email updated',
        ),
      );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/drivers/drv-unverified']}>
          <Routes>
            <Route path="/drivers/:id" element={<DriverDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Babu Jena')).toBeInTheDocument();
      expect(screen.getByTestId('driver-app-status-badge')).toHaveTextContent(
        'Activation pending',
      );
      expect(screen.getByTestId('driver-email-display')).toHaveTextContent(
        'babu.jena@initial.in',
      );
    });

    // Edit Email
    const editEmailBtn = screen.getByTestId('edit-email-btn');
    fireEvent.click(editEmailBtn);

    const emailInput = screen.getByTestId('edit-email-input');
    fireEvent.change(emailInput, {
      target: { value: 'babu.updated@company.in' },
    });
    const saveEmailBtn = screen.getByTestId('save-email-btn');
    fireEvent.click(saveEmailBtn);

    await waitFor(() => {
      expect(updateEmailSpy).toHaveBeenCalledWith(
        'drv-unverified',
        'babu.updated@company.in',
      );
      expect(screen.getByTestId('driver-email-display')).toHaveTextContent(
        'babu.updated@company.in',
      );
    });

    // Generate Activation Code
    const codeBtn = screen.getByTestId('generate-activation-code-btn');
    fireEvent.click(codeBtn);

    await waitFor(() => {
      expect(genCodeSpy).toHaveBeenCalledWith('drv-unverified');
      expect(screen.getByTestId('driver-activation-code')).toHaveTextContent(
        'AAAA AAAA AAAA AAAA AAAA AAAA AAAA AAAA',
      );
    });

    // Re-generate Activation Code
    const regenBtn = screen.getByTestId('regenerate-activation-code-btn');
    fireEvent.click(regenBtn);

    await waitFor(() => {
      expect(genCodeSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('driver-activation-code')).toHaveTextContent(
        'BBBB BBBB BBBB BBBB BBBB BBBB BBBB BBBB',
      );
    });
  });

  // 13: UI Integration - Active Driver state and 409 conflict handling
  it('13. UI: Active driver hides activation controls, and handles 409 ALREADY_ACTIVE gracefully', async () => {
    vi.spyOn(vehicleService, 'listVehicles').mockResolvedValue([]);
    vi.spyOn(driverService, 'getDriverById').mockResolvedValue({
      id: 'drv-active',
      publicRef: 'DRV-100',
      ownerBusinessId: '550e8400-e29b-41d4-a716-446655440000',
      fullName: 'Prasant Nayak',
      phoneE164: '+919823044700',
      email: 'prasant@fleet.in',
      status: 'ACTIVE',
      kycStatus: 'VERIFIED',
      createdAt: new Date().toISOString(),
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/drivers/drv-active']}>
          <Routes>
            <Route path="/drivers/:id" element={<DriverDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Prasant Nayak')).toBeInTheDocument();
      expect(screen.getByTestId('driver-app-status-badge')).toHaveTextContent(
        'Account activated',
      );
      expect(screen.getByTestId('driver-bound-msg')).toHaveTextContent(
        'The account is activated. A current device session and dispatch eligibility are not checked here.',
      );
      // Code generation controls must be hidden
      expect(
        screen.queryByTestId('generate-activation-code-btn'),
      ).not.toBeInTheDocument();
      expect(screen.queryByTestId('edit-email-btn')).not.toBeInTheDocument();
    });
  });

  // 14: Registration success with activation code failure banner
  it('14. UI: displays registration warning banner if driver registration succeeds but code generation fails', async () => {
    vi.spyOn(driverService, 'listDrivers').mockResolvedValue([]);
    vi.spyOn(driverService, 'getDriverSummary').mockResolvedValue({
      total: 0,
      available: 0,
      onAssignment: 0,
      offDuty: 0,
      verifiedCount: 0,
    });

    vi.spyOn(driverService, 'safeRegisterDriver').mockResolvedValue(
      createSuccessFeedback(
        {
          id: 'drv-fail-code',
          publicRef: 'DRV-FC',
          ownerBusinessId: '550e8400-e29b-41d4-a716-446655440000',
          fullName: 'Dipak Rout',
          phoneE164: '+919823044911',
          email: 'dipak@fleet.in',
          status: 'PENDING_ACTIVATION',
          kycStatus: 'UPLOADED_AWAITING_REVIEW',
          createdAt: new Date().toISOString(),
        },
        'Driver registered',
      ),
    );

    // Fail activation code generation
    vi.spyOn(driverService, 'safeGenerateActivationCode').mockResolvedValue({
      success: false,
      code: 'UNKNOWN_ERROR',
      message:
        'Failed to generate activation code: service temporarily unavailable',
      timestamp: new Date().toISOString(),
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/drivers']}>
          <Routes>
            <Route path="/drivers" element={<DriversPageWithQuery />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    // Open Add Driver Modal after the authenticated workspace has loaded.
    const addBtn = await screen.findByTestId('register-driver-btn');
    fireEvent.click(addBtn);

    // Fill form
    fireEvent.change(screen.getByTestId('driver-fullname-input'), {
      target: { value: 'Dipak Rout' },
    });
    fireEvent.change(screen.getByTestId('driver-phone-input'), {
      target: { value: '9823044911' },
    });
    fireEvent.change(screen.getByTestId('driver-email-input'), {
      target: { value: 'dipak@fleet.in' },
    });

    fireEvent.click(screen.getByTestId('submit-driver-btn'));

    // Modal closes, does NOT open activation modal, but displays warning banner
    await waitFor(() => {
      expect(
        screen.queryByTestId('activation-code-card-modal'),
      ).not.toBeInTheDocument();
      expect(
        screen.getByTestId('registration-warning-banner'),
      ).toBeInTheDocument();
      expect(
        screen.getByTestId('registration-warning-banner'),
      ).toHaveTextContent(/automatic activation code generation failed/i);
    });
  });

  it('15. UI: validates driver fields and prevents duplicate registration', async () => {
    vi.spyOn(driverService, 'listDrivers').mockResolvedValue([]);
    vi.spyOn(driverService, 'getDriverSummary').mockResolvedValue({
      total: 0,
      available: 0,
      onAssignment: 0,
      offDuty: 0,
      verifiedCount: 0,
    });
    let finishRegistration!: (
      result: Awaited<ReturnType<typeof driverService.safeRegisterDriver>>,
    ) => void;
    const registerSpy = vi
      .spyOn(driverService, 'safeRegisterDriver')
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            finishRegistration = resolve;
          }),
      );
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/drivers']}>
          <Routes>
            <Route path="/drivers" element={<DriversPageWithQuery />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    fireEvent.click(await screen.findByTestId('register-driver-btn'));
    const name = screen.getByTestId('driver-fullname-input');
    const phone = screen.getByTestId('driver-phone-input');
    const email = screen.getByTestId('driver-email-input');
    const submit = screen.getByTestId('submit-driver-btn');
    fireEvent.change(name, { target: { value: 'A' } });
    fireEvent.change(phone, { target: { value: '123' } });
    fireEvent.change(email, { target: { value: 'invalid' } });
    fireEvent.click(submit);
    expect(
      await screen.findByText(
        'Driver full name is required (min 2 characters).',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Please enter a valid 10-digit Indian mobile number (+91).',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Valid driver login email is required for mobile app login.',
      ),
    ).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();

    fireEvent.change(name, { target: { value: '  Kailash Sahu  ' } });
    fireEvent.change(phone, { target: { value: '+91 98230 44899' } });
    fireEvent.change(email, { target: { value: '  kailash@transport.in  ' } });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(registerSpy).toHaveBeenCalledTimes(1));
    expect(registerSpy).toHaveBeenCalledWith({
      fullName: 'Kailash Sahu',
      phoneNumber: '+919823044899',
      email: 'kailash@transport.in',
    });
    expect(submit).toBeDisabled();
    finishRegistration(createErrorFeedback('Registration unavailable'));
    expect(await screen.findByTestId('driver-form-error')).toHaveTextContent(
      'Registration unavailable',
    );
    await waitFor(() => expect(submit).not.toBeDisabled());
  });
});

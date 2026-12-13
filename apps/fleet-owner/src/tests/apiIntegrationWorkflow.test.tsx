import { readyFleetFixture } from './fixtures/fleet-identity';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { localStore, STORAGE_KEYS } from '@/data';
import { ApiError } from '@/api/client/apiError';
import { StatusReconciler } from '@/api/mappers/statusReconciler';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { apiAuthRepository } from '@/api/repositories/apiAuth.repository';
import {
  authRepository,
  ownerRepository,
  transportRequestRepository,
  vehicleRepository,
  driverRepository,
  assignmentRepository,
  documentRepository,
  notificationRepository,
  subscriptionRepository,
  poolingRepository,
  repositoryRegistry,
} from '@/repositories';
import { AuthService } from '@/services/auth.service';
import { TransportRequestService } from '@/services/transportRequest.service';
import { AssignmentService } from '@/services/assignment.service';
import { NotificationService } from '@/services/notification.service';
import { SubscriptionService } from '@/services/subscription.service';
import { PoolingService } from '@/services/pooling.service';

describe('Version 6 — Backend API Integration & Architecture (PRD 6.1 – 6.18)', () => {
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    const validUuid = '550e8400-e29b-41d4-a716-446655440000';
    localStore.set(STORAGE_KEYS.AUTH_SESSION, {
      fleetContext: readyFleetFixture(),
      userId: 'user-001',
      active: true,
      token: 'jwt-backend-token-xyz',
      phone: '98230 44812',
      email: 'owner@vt.in',
      user: {
        userId: 'user-001',
        email: 'owner@vt.in',
        businesses: [
          {
            id: validUuid,
            name: 'VT Logistics',
            kind: 'FLEET_OWNER',
            capabilities: ['FLEET_OPERATOR'],
          },
        ],
      },
    });
    apiOwnerRepository.setActiveBusinessId(validUuid);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('PRD 6.4 & 6.17 — Dynamic Repository Registry', () => {
    it('exposes API repository instances through the registry', () => {
      expect(repositoryRegistry.getApiAuth()).toBeDefined();
      expect(repositoryRegistry.getApiVehicle()).toBeDefined();
      expect(repositoryRegistry.getApiTransportRequest()).toBeDefined();
    });
  });

  describe('PRD 6.5 — Integrate Authentication APIs', () => {
    const authUrl = (input: RequestInfo | URL) =>
      input instanceof Request ? input.url : String(input);
    it('does not claim an OTP was sent when the API cannot be reached', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Failed to fetch'));

      const result = await new AuthService(
        apiAuthRepository,
      ).sendVerificationCode('owner@vt.in');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed to fetch');
    });

    it('does not create a session from the demo OTP when the backend rejects it', async () => {
      global.fetch = vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { code: 'INVALID_CREDENTIALS', message: 'Invalid OTP code' },
            { status: 400 },
          ),
        );

      const result = await new AuthService(apiAuthRepository).verifyOtp(
        '123456',
        'owner@vt.in',
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid OTP');
    });

    it('does not create a session when sign-in succeeds but /me rejects the session', async () => {
      global.fetch = vi.fn().mockImplementation((url: RequestInfo | URL) =>
        Promise.resolve(
          authUrl(url).includes('/api/v1/me')
            ? Response.json(
                { error: { message: 'Sign in required' } },
                { status: 401 },
              )
            : Response.json({
                user: { id: 'user-001', email: 'owner@vt.in' },
              }),
        ),
      );

      const result = await new AuthService(apiAuthRepository).verifyOtp(
        '654321',
        'owner@vt.in',
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Sign in required');
    });

    it('dispatches OTP and verifies session against backend API', async () => {
      const mockFetch = vi.fn().mockImplementation((url: RequestInfo | URL) => {
        const path = authUrl(url);
        if (path.includes('/api/auth/fleet/email-otp/send-verification-otp')) {
          return Promise.resolve(
            Response.json({ success: true, message: 'OTP sent' }),
          );
        }
        if (path.includes('/api/auth/fleet/sign-in/email-otp')) {
          return Promise.resolve(
            Response.json({
              user: { id: 'user-001', email: 'owner@vt.in' },
            }),
          );
        }
        if (path.includes('/api/v1/app-context/fleet'))
          return Promise.resolve(Response.json({ data: readyFleetFixture() }));
        if (path.includes('/api/v1/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                data: {
                  userId: 'user-001',
                  email: 'owner@vt.in',
                  phoneNumber: '',
                  businesses: [
                    {
                      id: '550e8400-e29b-41d4-a716-446655440000',
                      name: 'VT Logistics',
                      kind: 'FLEET_OWNER',
                      capabilities: ['FLEET_OPERATOR'],
                    },
                  ],
                },
              }),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      global.fetch = mockFetch;
      const authService = new AuthService(authRepository);

      const sendRes = await authService.sendVerificationCode('owner@vt.in');
      expect(sendRes.success).toBe(true);
      expect(authUrl(mockFetch.mock.calls[0][0])).toContain(
        '/api/auth/fleet/email-otp/send-verification-otp',
      );
      expect(mockFetch.mock.calls[0][1]?.method).toBe('POST');

      const verifyRes = await authService.verifyOtp('123456', 'owner@vt.in');
      expect(verifyRes.success).toBe(true);
      expect(authRepository.isAuthenticated()).toBe(true);
      expect(authRepository.resolveSession().session?.token).toBe(
        'session-cookie',
      );
    });

    it('rejects invalid OTP responses from backend without creating local session', async () => {
      global.fetch = vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { message: 'Invalid OTP code', code: 'INVALID_CREDENTIALS' },
            { status: 400 },
          ),
        );

      const authService = new AuthService(authRepository);
      const verifyRes = await authService.verifyOtp('000000', 'owner@vt.in');
      expect(verifyRes.success).toBe(false);
      expect(verifyRes.error).toContain('Invalid OTP');
    });

    it('revokes the Better Auth session with credentials in API mode and clears the snapshot on success', async () => {
      let capturedUrl = '';
      let capturedOptions: any = null;

      global.fetch = vi
        .fn()
        .mockImplementation((url: RequestInfo | URL, options: any) => {
          if (authUrl(url).includes('/api/auth/fleet/sign-out')) {
            capturedUrl = authUrl(url);
            capturedOptions = options;
            return Promise.resolve(Response.json({ success: true }));
          }
          return Promise.reject(new Error(`Unhandled URL: ${url}`));
        });

      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-001',
        fleetContext: readyFleetFixture(),
        active: true,
        token: 'jwt-backend-token-xyz',
        phone: '98230 44812',
        email: 'owner@vt.in',
        user: {
          userId: 'user-001',
          email: 'owner@vt.in',
          businesses: [
            {
              id: validUuid,
              name: 'VT Logistics',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });
      apiOwnerRepository.setActiveBusinessId(validUuid);
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        phone: '9823044812',
        email: 'owner@vt.in',
        token: 'token-active-session',
        active: true,
        signedInAt: new Date().toISOString(),
      });
      expect(authRepository.isAuthenticated()).toBe(true);

      await authRepository.signOut();

      expect(capturedUrl).toContain('/api/auth/fleet/sign-out');
      expect(capturedOptions?.method).toBe('POST');
      expect(capturedOptions?.credentials).toBe('include');
      expect(capturedOptions?.body).toBeDefined();
      expect(authRepository.isAuthenticated()).toBe(false);
      expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
    });

    it('clears private local state if backend sign-out fails and propagates the error', async () => {
      global.fetch = vi.fn().mockImplementation((url: RequestInfo | URL) => {
        if (authUrl(url).includes('/api/auth/fleet/sign-out')) {
          return Promise.resolve(
            Response.json(
              {
                code: 'SERVER_ERROR',
                message: 'Internal server error during sign-out',
              },
              { status: 500 },
            ),
          );
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-001',
        fleetContext: readyFleetFixture(),
        active: true,
        token: 'jwt-backend-token-xyz',
        phone: '98230 44812',
        email: 'owner@vt.in',
        user: {
          userId: 'user-001',
          email: 'owner@vt.in',
          businesses: [
            {
              id: validUuid,
              name: 'VT Logistics',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });
      apiOwnerRepository.setActiveBusinessId(validUuid);
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        phone: '9823044812',
        email: 'owner@vt.in',
        token: 'token-active-session',
        active: true,
        signedInAt: new Date().toISOString(),
      });
      expect(authRepository.isAuthenticated()).toBe(true);

      await expect(authRepository.signOut()).rejects.toThrow();
      expect(authRepository.isAuthenticated()).toBe(false);
      expect(localStore.get(STORAGE_KEYS.AUTH_SESSION, null)).toBeNull();
    });

    it('prevents duplicate concurrent sign-out requests while one is already in progress', async () => {
      let callCount = 0;
      global.fetch = vi.fn().mockImplementation((url: RequestInfo | URL) => {
        if (authUrl(url).includes('/api/auth/fleet/sign-out')) {
          callCount++;
          return new Promise((resolve) => {
            setTimeout(() => {
              resolve(Response.json({ success: true }));
            }, 30);
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        userId: 'user-001',
        fleetContext: readyFleetFixture(),
        active: true,
        token: 'jwt-backend-token-xyz',
        phone: '98230 44812',
        email: 'owner@vt.in',
        user: {
          userId: 'user-001',
          email: 'owner@vt.in',
          businesses: [
            {
              id: validUuid,
              name: 'VT Logistics',
              kind: 'FLEET_OWNER',
              capabilities: ['FLEET_OPERATOR'],
            },
          ],
        },
      });
      apiOwnerRepository.setActiveBusinessId(validUuid);
      localStore.set(STORAGE_KEYS.AUTH_SESSION, {
        phone: '9823044812',
        email: 'owner@vt.in',
        token: 'token-active-session',
        active: true,
        signedInAt: new Date().toISOString(),
      });

      // Call signOut concurrently twice
      await Promise.all([authRepository.signOut(), authRepository.signOut()]);

      expect(callCount).toBe(1);
      expect(authRepository.isAuthenticated()).toBe(false);
    });
  });

  describe('PRD 6.6 — Integrate Workspace & Profile APIs', () => {
    it('loads owner workspace and profile from backend schema', async () => {
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/businesses/')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                id: '550e8400-e29b-41d4-a716-446655440000',
                public_ref: 'MAHALAXMI-01',
                name: 'Mahalaxmi Transport Services',
                kind: 'FLEET_OWNER',
                status: 'ACTIVE',
                primary_phone_e164: '+91 98230 44812',
                total_vehicles: 5,
                active_vehicles: 4,
                total_drivers: 4,
                verified_drivers: 3,
              }),
          });
        }
        if (url.includes('/api/v1/me')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                userId: 'user-001',
                profile: { display_name: 'Rakesh Sharma', status: 'ACTIVE' },
                phoneNumber: '+91 98230 44812',
                email: 'rakesh.sharma@mahalaxmitransport.com',
                status: 'ACTIVE',
              }),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const business = await ownerRepository.getBusiness();
      expect(business.id).toBe('550e8400-e29b-41d4-a716-446655440000');
      expect(business.name).toBe('Mahalaxmi Transport Services');
      expect(business.fleetSummary?.totalVehicles).toBe(5);

      const profile = await ownerRepository.getProfile();
      expect(profile.displayName).toBe('Rakesh Sharma');
      expect(profile.authUserId).toBe('user-001');
    });
  });

  describe('PRD 6.7 — Integrate Transport Request & Freight Estimate APIs', () => {
    it('retrieves requests and accepts request via backend endpoint', async () => {
      const mockDbRow = {
        id: 'TR-2026-0142',
        consignment_id: 'csg-2026-0142',
        public_ref: 'TR-2026-0142',
        display_ref: 'TR-0142',
        owner_business_id: '550e8400-e29b-41d4-a716-446655440000',
        status: 'NEW',
        origin_location: 'Bhubaneswar APMC',
        destination_location: 'Kolkata Wholesale Market',
        distance_km: 440,
        route_summary: 'Bhubaneswar → Kolkata',
        commodity_name: 'Commercial produce',
        weight_kg: 18400,
        volume_m3: 42,
        formatted_estimate: '₹45,300',
        created_at: '2026-10-31T08:30:00Z',
      };

      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/transport-requests/TR-2026-0142/accept')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ ...mockDbRow, status: 'ACCEPTED' }),
          });
        }
        if (url.includes('/api/v1/transport-requests/TR-2026-0142')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(mockDbRow),
          });
        }
        if (url.includes('/api/v1/transport-requests')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve([mockDbRow]),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const reqService = new TransportRequestService(
        transportRequestRepository,
      );
      const requests = await reqService.listRequests();
      expect(requests).toHaveLength(1);
      expect(requests[0].id).toBe('TR-2026-0142');
      expect(requests[0].cargo.weightTonnes).toBe(18.4);

      const acceptedReq = await reqService.acceptRequest('TR-2026-0142');
      expect(acceptedReq.status).toBe('ACCEPTED');
    });
  });

  describe('PRD 6.8 & 6.9 — Integrate Vehicle, Document & Driver APIs', () => {
    it('maps vehicle and driver database payloads and evaluates backend eligibility', async () => {
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/vehicles/eligibility')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve([
                {
                  vehicle: {
                    id: 'OD-02-AB-4471',
                    registration_number: 'OD-02-AB-4471',
                    payload_capacity_kg: 19000,
                    volumetric_capacity_m3: 58,
                    status: 'AVAILABLE',
                    verification_status: 'VERIFIED',
                  },
                  is_eligible: true,
                  weight_eligible: true,
                  volume_eligible: true,
                  reasons: [],
                },
              ]),
          });
        }
        if (url.includes('/api/v1/drivers/eligibility')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve([
                {
                  driver: {
                    id: 'Ramesh-Behera',
                    full_name: 'Ramesh Behera',
                    phone_e164: '+91 98230 44812',
                    status: 'AVAILABLE',
                    kyc_status: 'VERIFIED',
                  },
                  is_eligible: true,
                  reasons: [],
                },
              ]),
          });
        }
        if (url.includes('/api/v1/vehicles')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve([
                {
                  id: 'OD-02-AB-4471',
                  registration_number: 'OD-02-AB-4471',
                  payload_capacity_kg: 19000,
                  volumetric_capacity_m3: 58,
                  status: 'AVAILABLE',
                  verification_status: 'VERIFIED',
                },
              ]),
          });
        }
        if (url.includes('/api/v1/drivers')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve([
                {
                  id: 'Ramesh-Behera',
                  full_name: 'Ramesh Behera',
                  phone_e164: '+91 98230 44812',
                  status: 'AVAILABLE',
                  kyc_status: 'VERIFIED',
                },
              ]),
          });
        }
        if (url.includes('/api/v1/documents')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve([
                {
                  id: 'doc-001',
                  entity_type: 'vehicle',
                  entity_id: 'OD-02-AB-4471',
                  evidence_type: 'REGISTRATION_CERTIFICATE',
                  status: 'VERIFIED',
                  file_name: 'RC.pdf',
                  file_size_bytes: 512000,
                },
              ]),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const vehEligibility = await vehicleRepository.checkEligibility({
        requiredPayloadTonnes: 18.4,
        requiredVolumeM3: 42,
      });
      expect(vehEligibility).toHaveLength(1);
      expect(vehEligibility[0].isEligible).toBe(true);
      expect(vehEligibility[0].vehicle.capacity.payloadTonnes).toBe(19.0);

      const drvEligibility = await driverRepository.checkEligibility();
      expect(drvEligibility).toHaveLength(1);
      expect(drvEligibility[0].isEligible).toBe(true);

      const docs = await documentRepository.getAll();
      expect(docs).toHaveLength(1);
      expect(docs[0].kind).toBe('REGISTRATION_CERTIFICATE');
      expect(docs[0].verificationStatus).toBe('VERIFIED');
    });
  });

  describe('PRD 6.10 — Integrate Assignment and Trip APIs', () => {
    it('creates and acknowledges assignment using backend responses', async () => {
      const mockAsn = {
        id: 'ASN-0131',
        public_ref: 'ASN-0131',
        trip_id: 'trp-0131',
        transport_request_id: 'TR-2026-0131',
        transport_request_ref: 'TR-2026-0131',
        vehicle_id: 'OD-02-CD-1190',
        vehicle_registration: 'OD-02-CD-1190',
        driver_id: 'Sanjay-Nayak',
        driver_name: 'Sanjay Nayak',
        status: 'AWAITING_ACK',
        category: 'AWAITING ACK',
        assigned_by: 'user-001',
        assigned_at: '2026-10-31T08:10:00Z',
        acknowledgement_due_at: '2026-10-31T09:10:00Z',
        milestone_description: 'Awaiting acknowledgement',
        last_update_display: '09:41',
      };

      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/assignments/ASN-0131/acknowledge')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                ...mockAsn,
                status: 'ACKNOWLEDGED',
                category: 'ACTIVE',
                acknowledged_at: new Date().toISOString(),
              }),
          });
        }
        if (url.includes('/api/v1/assignments/ASN-0131')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(mockAsn),
          });
        }
        if (url.includes('/api/v1/assignments')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve([mockAsn]),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const asnService = new AssignmentService(assignmentRepository);
      const ackTrip = await asnService.acknowledgeTrip('ASN-0131');
      expect(ackTrip.status).toBe('ACKNOWLEDGED');
      expect(ackTrip.category).toBe('ACTIVE');
    });
  });

  describe('PRD 6.11 — Integrate Pooling APIs', () => {
    it('retrieves pooling scenario and evaluates fit constraints', async () => {
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/pooling/scenario')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                trucks: [
                  {
                    id: 'truck-a',
                    displayRef: 'Truck A',
                    vehicleRegistration: 'OD-02-AB-4471',
                    categoryName: '32 ft MXL · closed',
                    routeSummary: 'Bhubaneswar → Cuttack → Kolkata',
                    capacity: { payloadTonnes: 19.0, volumeM3: 58 },
                    currentLoad: { weightTonnes: 18.0, volumeM3: 42 },
                    assignedConsignmentIds: ['csg-0101', 'csg-0102'],
                  },
                ],
                consignments: [],
                allocations: [],
                totalAvailablePayloadTonnes: 1.0,
                totalAvailableVolumeM3: 16.0,
              }),
          });
        }
        if (url.includes('/api/v1/pooling/evaluate-fit')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                isEligible: false,
                weightEligible: false,
                volumeEligible: true,
                reasons: [
                  'Weight constraint exceeded: 12.0 t + 18.0 t aboard = 30.0 t > 19.0 t max',
                ],
              }),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const poolingService = new PoolingService(poolingRepository);
      const scenario = await poolingService.getScenario();
      expect(scenario.trucks).toHaveLength(1);

      const fit = await poolingRepository.evaluateFit({
        truckId: 'truck-a',
        consignment: {
          id: 'csg-0104',
          displayRef: 'C4',
          publicRef: 'CSG-0104',
          commodity: 'Heavy industrial machinery',
          weightTonnes: 12.0,
          volumeM3: 30,
          origin: 'Cuttack Goods Yard',
          destination: 'Balasore Industrial Area',
        },
      });
      expect(fit.isEligible).toBe(false);
      expect(fit.reasons[0]).toContain('Weight constraint exceeded');
    });
  });

  describe('PRD 6.12 — Integrate Notification APIs', () => {
    it('retrieves backend notifications and marks notification as read', async () => {
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/notifications/notif-1/read')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                id: 'notif-1',
                user_id: 'user-001',
                type: 'ACK_OVERDUE',
                title: 'Acknowledgement overdue',
                body: 'TR-0131 not acknowledged within 1 hour',
                status: 'READ',
                read_at: new Date().toISOString(),
                action_url: '/assignments/TR-2026-0131',
              }),
          });
        }
        if (url.includes('/notifications')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve([
                {
                  id: 'notif-1',
                  user_id: 'user-001',
                  type: 'ACK_OVERDUE',
                  title: 'Acknowledgement overdue',
                  body: 'TR-0131 not acknowledged within 1 hour',
                  status: 'UNREAD',
                  action_url: '/assignments/TR-2026-0131',
                },
              ]),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const notifService = new NotificationService(notificationRepository);
      const list = await notifService.listNotifications();
      expect(list).toHaveLength(1);
      expect(list[0].unread).toBe(true);

      const updated = await notifService.markAsRead('notif-1');
      expect(updated.unread).toBe(false);
    });
  });

  describe('PRD 6.13 — Integrate Subscription APIs', () => {
    it('retrieves the ₹899 per business demo subscription and processes simulation via API', async () => {
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/subscriptions/current')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                id: 'sub-active-01',
                business_id: '550e8400-e29b-41d4-a716-446655440000',
                driver_id: 'Ramesh-Behera',
                driver_name: 'Ramesh Behera',
                plan_id: 'owner_plan_monthly',
                status: 'ACTIVE',
                starts_at: '2026-10-31T00:00:00Z',
                ends_at: '2026-11-30T23:59:59Z',
                valid_until_display: '30 Nov 2026',
                is_demo: true,
              }),
          });
        }
        if (url.includes('/api/v1/subscriptions/demo')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                payment: {
                  id: 'tx-sim-001',
                  public_ref: 'SW-PAY-9999',
                  subscription_id: 'sub-active-01',
                  payment_method: 'UPI',
                  amount_minor: 89900,
                  currency: 'INR',
                  status: 'SUCCEEDED_DEMO',
                  created_at: '2026-12-04T06:00:00.000Z',
                  is_demo: true,
                },
                subscription: {
                  id: 'sub-active-01',
                  business_id: '550e8400-e29b-41d4-a716-446655440000',
                  plan_id: 'owner_plan_monthly',
                  status: 'ACTIVE_DEMO',
                  valid_until_display: '31 Dec 2026',
                  is_demo: true,
                },
              }),
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      const subService = new SubscriptionService(subscriptionRepository);
      const sub = await subService.getCurrentSubscription();
      expect(sub.plan.priceMinor).toBe(89900);
      expect(sub.status).toBe('ACTIVE');

      const payRes = await subService.processPayment({
        method: 'UPI',
        driverId: 'Ramesh-Behera',
      });
      expect(payRes.transaction.formattedAmount).toBe('₹899');
      expect(payRes.subscription.status).toBe('ACTIVE');
    });
  });

  describe('PRD 6.14 — Status Reconciliation & Normalization', () => {
    it('normalizes legacy and backend enum strings to agreed unions', () => {
      expect(StatusReconciler.reconcileVehicleStatus('FREE')).toBe('AVAILABLE');
      expect(StatusReconciler.reconcileVehicleStatus('BUSY')).toBe(
        'ON_ASSIGNMENT',
      );
      expect(StatusReconciler.reconcileVehicleStatus('UNKNOWN_STATE')).toBe(
        'UNAVAILABLE',
      );

      expect(StatusReconciler.reconcileVehicleVerification('APPROVED')).toBe(
        'VERIFIED',
      );
      expect(StatusReconciler.reconcileVehicleVerification('RC_MISSING')).toBe(
        'MISSING_RC',
      );
      expect(StatusReconciler.reconcileVehicleVerification('UNKNOWN')).toBe(
        'REJECTED',
      );

      expect(StatusReconciler.reconcileRequestStatus('OPEN')).toBe('NEW');
      expect(StatusReconciler.reconcileRequestStatus('CONFIRMED')).toBe(
        'ACCEPTED',
      );
      expect(StatusReconciler.reconcileRequestStatus('FUTURE_STATUS')).toBe(
        'EXPIRED',
      );

      expect(StatusReconciler.reconcileAssignmentStatus('DISPATCHED')).toBe(
        'AWAITING_ACK',
      );
      expect(StatusReconciler.reconcileAssignmentStatus('LINEHAUL')).toBe(
        'IN_PROGRESS',
      );
      expect(StatusReconciler.reconcileAssignmentStatus('UNKNOWN_STATE')).toBe(
        'CANCELLED',
      );

      expect(StatusReconciler.reconcileSubscriptionStatus('PAID')).toBe(
        'ACTIVE',
      );
      expect(StatusReconciler.reconcileSubscriptionStatus('LAPSED')).toBe(
        'EXPIRED',
      );
      expect(
        StatusReconciler.reconcileSubscriptionStatus('NEW_UNRECOGNIZED'),
      ).toBe('LOCKED');
    });
  });

  describe('PRD 6.15 — API Error & Conflict Handling', () => {
    it('maps HTTP status codes and extracts field validation errors', () => {
      const err = ApiError.fromResponse(400, {
        message: 'Invalid payload submitted',
        fieldErrors: { registrationNumber: 'Must match standard format' },
      });

      expect(err.status).toBe(400);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.fieldErrors?.registrationNumber).toBe(
        'Must match standard format',
      );
    });

    it('identifies 409 conflict and 401 unauthorized errors', () => {
      const conflictErr = ApiError.fromResponse(409, {
        message:
          'Vehicle OD-02-AB-4471 is already assigned to active trip TR-0131',
      });
      expect(conflictErr.isConflict).toBe(true);
      expect(conflictErr.status).toBe(409);

      const authErr = ApiError.fromResponse(401, {
        message: 'Session token expired',
      });
      expect(authErr.isAuthError).toBe(true);
      expect(authErr.status).toBe(401);
    });
  });
});

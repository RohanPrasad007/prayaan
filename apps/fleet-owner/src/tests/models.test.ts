import { describe, it, expect } from 'vitest';
import {
  OwnerBusiness,
  TransportRequest,
  FreightEstimate,
  Vehicle,
  Driver,
  FleetDocument,
  DriverAssignment,
  Trip,
  TripMilestone,
  TripException,
  FleetNotification,
  Subscription,
  SimulatedTransaction,
  OWNER_MONTHLY_PLAN,
  formatINR,
  createFreightEstimateLineItems,
  createSimulatedTransaction,
} from '@/models';

describe('PRD 0.10 Core Data Models', () => {
  it('1. Owner: defines business with consistent identifier and members relationship', () => {
    const owner: OwnerBusiness = {
      id: 'biz-001',
      publicRef: 'MAHALAXMI-01',
      name: 'Mahalaxmi Roadlines',
      kind: 'FLEET_OWNER',
      status: 'ACTIVE',
      primaryPhoneE164: '+919823044812',
      createdBy: 'user-001',
      createdAt: '2026-10-31T08:00:00Z',
      fleetSummary: {
        totalVehicles: 8,
        activeVehicles: 4,
        totalDrivers: 4,
        verifiedDrivers: 4,
      },
      memberships: [
        {
          id: 'mem-001',
          businessId: 'biz-001',
          authUserId: 'user-001',
          role: 'OWNER',
          status: 'ACTIVE',
          createdAt: '2026-10-31T08:00:00Z',
        },
      ],
    };

    expect(owner.id).toBe('biz-001');
    expect(owner.publicRef).toBe('MAHALAXMI-01');
    expect(owner.fleetSummary?.totalVehicles).toBe(8);
    expect(owner.memberships?.[0].role).toBe('OWNER');
  });

  it('2. Transport Request: defines route, cargo, and relationship to freight estimate', () => {
    const request: TransportRequest = {
      id: 'tr-0142',
      publicRef: 'TR-2026-0142',
      displayRef: 'TR-0142',
      ownerBusinessId: 'biz-001',
      consignmentId: 'csg-0142',
      status: 'NEW',
      origin: {
        locationName: 'Bhubaneswar APMC',
        windowStart: '2026-11-02T06:00:00Z',
        windowEnd: '2026-11-02T10:00:00Z',
      },
      destination: {
        locationName: 'Kolkata Wholesale Market',
        windowStart: '2026-11-03T14:00:00Z',
        windowEnd: '2026-11-03T18:00:00Z',
      },
      distanceKm: 440,
      routeSummary: 'Bhubaneswar → Kolkata',
      cargo: {
        commodityName: 'Commercial produce',
        weightKg: 18400,
        weightTonnes: 18.4,
        volumeM3: 42,
        handlingNotes: 'Keep dry. Dock loading only.',
      },
      receivedAt: '2026-10-31T08:30:00Z',
      deadlineAt: '2026-11-03T18:00:00Z',
      createdAt: '2026-10-31T08:30:00Z',
      formattedEstimate: '₹45,300',
    };

    expect(request.id).toBe('tr-0142');
    expect(request.cargo.weightTonnes).toBe(18.4);
    expect(request.cargo.volumeM3).toBe(42);
    expect(request.decidedAt).toBeUndefined(); // Unknown/optional safe representation
  });

  it('3. Freight Estimate: calculates line items and formats currency correctly', () => {
    const lineItems = createFreightEstimateLineItems({
      baseRateMinor: 3850000,
      bodyMultiplierBp: 11000,
      tollsMinor: 215000,
      extrasMinor: 80000,
    });

    const estimate: FreightEstimate = {
      id: 'est-0142',
      consignmentId: 'csg-0142',
      rateCardId: 'rc-v03',
      distanceKm: 440,
      distanceMeters: 440000,
      baseRateMinor: 3850000,
      bodyMultiplierBp: 11000,
      tollsMinor: 215000,
      extrasMinor: 80000,
      totalAmountMinor: 4530000,
      currency: 'INR',
      source: 'Rate card v0.3',
      createdAt: '2026-10-31T08:30:00Z',
      lineItems,
      formattedTotal: formatINR(4530000),
    };

    expect(estimate.formattedTotal).toBe('₹45,300');
    expect(estimate.lineItems.length).toBe(4);
    expect(estimate.lineItems[0].formattedAmount).toBe('₹38,500');
  });

  it('4. Vehicle: defines payload, volume, compliance and driver associations', () => {
    const vehicle: Vehicle = {
      id: 'veh-001',
      publicRef: 'VEH-001',
      registrationNumber: 'OD-02-AB-4471',
      ownerBusinessId: 'biz-001',
      bodyType: 'CLOSED_CONTAINER',
      categoryName: '32 ft MXL · closed',
      capacity: {
        payloadKg: 19000,
        payloadTonnes: 19.0,
        volumeM3: 58,
      },
      status: 'AVAILABLE',
      verificationStatus: 'VERIFIED',
      associatedDriverId: 'drv-001',
      associatedDriverName: 'Ramesh Behera',
      createdAt: '2026-10-31T00:00:00Z',
    };

    expect(vehicle.registrationNumber).toBe('OD-02-AB-4471');
    expect(vehicle.capacity.payloadTonnes).toBe(19.0);
    expect(vehicle.associatedDriverName).toBe('Ramesh Behera');
    expect(vehicle.activeTripRef).toBeUndefined(); // Safe optional handling
  });

  it('5. Driver: defines contact, KYC, and vehicle associations', () => {
    const driver: Driver = {
      id: 'drv-001',
      publicRef: 'DRV-001',
      ownerBusinessId: 'biz-001',
      fullName: 'Ramesh Behera',
      phoneE164: '+91 98230 44812',
      licenseNumber: 'OD-0220190045231',
      status: 'AVAILABLE',
      kycStatus: 'VERIFIED',
      associatedVehicleId: 'veh-001',
      associatedVehicleRegistration: 'OD-02-AB-4471',
      activeJobRef: '—',
      createdAt: '2026-10-31T00:00:00Z',
    };

    expect(driver.fullName).toBe('Ramesh Behera');
    expect(driver.kycStatus).toBe('VERIFIED');
    expect(driver.associatedVehicleRegistration).toBe('OD-02-AB-4471');
  });

  it('6. Document: represents RC/DL with verification status and file metadata', () => {
    const doc: FleetDocument = {
      id: 'doc-001',
      entityKind: 'VEHICLE',
      entityId: 'veh-001',
      kind: 'REGISTRATION_CERTIFICATE',
      documentNumber: 'OD-02-AB-4471',
      fileName: 'rc_od02ab4471.pdf',
      fileSizeBytes: 1048576,
      mimeType: 'application/pdf',
      storagePath: '/documents/vehicles/veh-001/rc.pdf',
      verificationStatus: 'VERIFIED',
      uploadedAt: '2026-10-30T10:00:00Z',
      verifiedAt: '2026-10-30T12:00:00Z',
      createdAt: '2026-10-30T10:00:00Z',
    };

    expect(doc.entityKind).toBe('VEHICLE');
    expect(doc.verificationStatus).toBe('VERIFIED');
    expect(doc.rejectionReason).toBeUndefined();
  });

  it('7. Assignment: links transport request, vehicle, driver, and 1-hour ack timer', () => {
    const assignment: DriverAssignment = {
      id: 'asn-0131',
      publicRef: 'ASN-0131',
      tripId: 'trp-0131',
      transportRequestId: 'tr-0131',
      transportRequestRef: 'TR-2026-0131',
      ownerBusinessId: 'biz-001',
      vehicleId: 'veh-004',
      vehicleRegistration: 'OD-02-CD-1190',
      driverId: 'drv-002',
      driverName: 'Sanjay Nayak',
      status: 'ACK_OVERDUE',
      category: 'AWAITING ACK',
      assignedBy: 'user-001',
      assignedAt: '2026-10-31T08:10:00Z',
      acknowledgementDueAt: '2026-10-31T09:10:00Z',
      milestoneDescription: 'Awaiting acknowledgement',
      lastUpdateDisplay: '09:41',
      createdAt: '2026-10-31T08:10:00Z',
    };

    expect(assignment.status).toBe('ACK_OVERDUE');
    expect(assignment.vehicleRegistration).toBe('OD-02-CD-1190');
    expect(assignment.driverName).toBe('Sanjay Nayak');
  });

  it('8. Trip & Milestones: tracks progress and handles load event discrepancies', () => {
    const milestone: TripMilestone = {
      id: 'ms-01',
      tripId: 'trp-0128',
      kind: 'LOADING_COMPLETED',
      title: 'Loading',
      status: 'DISCREPANCY',
      actualAt: '2026-10-31T08:55:00Z',
      notes: 'Driver reported discrepancy during loading.',
      createdAt: '2026-10-31T08:55:00Z',
    };

    const trip: Trip = {
      id: 'trp-0128',
      publicRef: 'TRP-2026-0128',
      ownerBusinessId: 'biz-001',
      transportRequestId: 'tr-0128',
      transportRequestRef: 'TR-0128',
      status: 'EXCEPTION',
      currentMilestone: 'Loading',
      milestones: [milestone],
      loadEvents: [
        {
          id: 'le-01',
          tripId: 'trp-0128',
          consignmentId: 'csg-0128',
          driverId: 'drv-001',
          kind: 'LOAD',
          plannedWeightKg: 18400,
          actualWeightKg: 17900,
          status: 'DISCREPANCY',
          discrepancyNote: 'Loaded 17.9 t vs 18.4 t',
          createdAt: '2026-10-31T08:55:00Z',
        },
      ],
      createdAt: '2026-10-31T08:00:00Z',
    };

    expect(trip.status).toBe('EXCEPTION');
    expect(trip.loadEvents?.[0].actualWeightKg).toBe(17900);
  });

  it('9. Exception: defines incident category, response due timer and updates', () => {
    const exception: TripException = {
      id: 'inc-0128',
      publicRef: 'INC-0128',
      tripId: 'trp-0128',
      tripRef: 'TR-0128',
      reportedBy: 'Driver: R. Behera',
      category: 'WEIGHT_DISCREPANCY',
      severity: 'HIGH',
      status: 'OPEN',
      title: 'Discrepancy: Loaded 17.9 t vs 18.4 t',
      description: 'Discrepancy detected at origin weight bridge.',
      responseDueAt: '2026-10-31T10:55:00Z',
      discrepancyMetrics: {
        plannedWeightKg: 18400,
        actualWeightKg: 17900,
        differenceWeightKg: -500,
      },
      updates: [
        {
          id: 'upd-01',
          incidentId: 'inc-0128',
          actorUserId: 'user-001',
          actorName: 'Dispatcher',
          message: 'Contacting consignor for bill of lading adjustment.',
          createdAt: '2026-10-31T09:15:00Z',
        },
      ],
      createdAt: '2026-10-31T08:55:00Z',
    };

    expect(exception.category).toBe('WEIGHT_DISCREPANCY');
    expect(exception.discrepancyMetrics?.differenceWeightKg).toBe(-500);
    expect(exception.updates.length).toBe(1);
  });

  it('10. Notification: supports unread state, badges, and deep action link', () => {
    const notification: FleetNotification = {
      id: 'notif-01',
      authUserId: 'user-001',
      unread: true,
      kind: 'ACK_OVERDUE',
      badgeText: 'ACK OVERDUE',
      title: 'Acknowledgement overdue',
      message: 'TR-0131 not acknowledged within 1 hour',
      timestampDisplay: '09:41',
      linkUrl: '/assignments/TR-2026-0131',
      entityKind: 'ASSIGNMENT',
      entityId: 'asn-0131',
      createdAt: '2026-10-31T09:41:00Z',
    };

    expect(notification.unread).toBe(true);
    expect(notification.badgeText).toBe('ACK OVERDUE');
    expect(notification.linkUrl).toBe('/assignments/TR-2026-0131');
  });

  it('11. Subscription: defines active plan, validity period and demo flag', () => {
    const subscription: Subscription = {
      id: 'sub-001',
      businessId: 'biz-001',
      planId: 'owner_plan_monthly',
      status: 'ACTIVE',
      startsAt: '2026-10-31T00:00:00Z',
      endsAt: '2026-11-30T23:59:59Z',
      validUntilDisplay: '30 Nov 2026',
      isDemo: true,
      autoRenewal: false,
      plan: OWNER_MONTHLY_PLAN,
      createdAt: '2026-10-31T00:00:00Z',
    };

    expect(subscription.status).toBe('ACTIVE');
    expect(subscription.isDemo).toBe(true);
    expect(subscription.plan.formattedPrice).toBe('₹899 / month');
  });

  it('12. Simulated Transaction: records payment method, status, and demo indicator', () => {
    const tx: SimulatedTransaction = createSimulatedTransaction({
      subscriptionId: 'sub-001',
      method: 'UPI',
      amountMinor: 89900,
      status: 'CONFIRMED',
    });

    expect(tx.isDemo).toBe(true);
    expect(tx.method).toBe('UPI');
    expect(tx.formattedAmount).toBe('₹899');
    expect(tx.status).toBe('CONFIRMED');
    expect(tx.publicRef).toMatch(/^SW-PAY-\d+/);
  });
});


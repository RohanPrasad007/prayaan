import type { IHelpRepository } from '../interfaces/IHelpRepository';
import { type Result, createSuccess, createError } from '@/src/models/common';
import type {
  HelpTopic,
  HelpTopicCategory,
  SupportContact,
  LocalSupportRequest,
} from '@/src/models/help';
import AsyncStorage from '@/src/storage/compatible-storage';
import type { DriverProfile } from '@/src/models/driver';
import type { Trip } from '@/src/models/trip';
import type { Shipment } from '@/src/models/shipment';

import { StorageManager, STORAGE_KEYS } from '@/src/storage/storageManager';
import { APP_CONFIG } from '@/src/constants/config';
import { ACTIVE_DRIVER_KEY } from './SqliteSyncRepository';

const SEEDED_HELP_TOPICS: HelpTopic[] = [
  {
    id: 'top-otp-01',
    category: 'trip_lifecycle',
    categoryLabel: 'Trips & OTP',
    title: 'Origin & Destination Gate OTP Verification',
    summary:
      'Why 6-digit OTP verification is required at facility gates and how to obtain it.',
    details: [
      'At pickup, ask the seller for the 6-digit pickup handover code. Inspection and arrival alone do not authorize loading.',
      'At destination, present cargo to the receiver incharge and collect the Delivery OTP once offloaded.',
    ],
    relatedRoute: '/(app)/trip/pickup',
    relatedRouteLabel: 'OPEN PICKUP SCREEN →',
  },
  {
    id: 'top-chk-02',
    category: 'checklists_weighbridge',
    categoryLabel: 'Checklists & Tare',
    title: 'Mandatory Inspection Checklists & Weighbridge',
    summary:
      'Completing trailer bed safety, lashing tension, and tare weight records.',
    details: [
      'Complete every required pre-load inspection. Loading still requires seller handover and current server readiness checks.',
      'Always record the unladen vehicle tare weight before entering the active loading bay.',
      'Tolerance follows the accepted configured policy. Unconfigured or excessive variance requires review; do not assume automatic approval.',
    ],
    relatedRoute: '/(app)/trip/evidence',
    relatedRouteLabel: 'OPEN EVIDENCE & CHECKLISTS →',
  },
  {
    id: 'top-ewb-03',
    category: 'eway_bill',
    categoryLabel: 'E-Way Bill',
    title: 'Official E-Way Bill Availability',
    summary: `${APP_CONFIG.BRAND_NAME} records party-issued e-way evidence; it does not issue an official e-way bill.`,
    details: [
      `${APP_CONFIG.BRAND_NAME} does not generate or officially verify government e-way bills. Use the authorized trip evidence and document packet for supplied records.`,
      'Ask the registered transporter or fleet operations contact for the issued document from the official system.',
      `Do not use ${APP_CONFIG.BRAND_NAME} trip details or a sample document as proof of an issued e-way bill.`,
    ],
    relatedRoute: '/(app)/trip/eway-bill',
    relatedRouteLabel: 'CHECK AVAILABILITY →',
  },
  {
    id: 'top-off-04',
    category: 'offline_sync',
    categoryLabel: 'Offline Sync',
    title: 'Offline Mode & Pending Synchronizations',
    summary:
      'How the app functions when driving through zero-cellular highway zones.',
    details: [
      'Supported trip actions can be queued on this device while offline. Photo uploads and OTP checks need a connection.',
      `The Sync Queue shows which actions are pending, failed, or confirmed by ${APP_CONFIG.BRAND_NAME}.`,
      'Open the app with a connection to retry pending actions. Check for server confirmation before relying on an update.',
    ],
    relatedRoute: '/(app)/sync',
    relatedRouteLabel: 'VIEW OFFLINE QUEUE →',
  },
  {
    id: 'top-inc-05',
    category: 'breakdown_sos',
    categoryLabel: 'Breakdown & SOS',
    title: 'Breakdown Reporting vs Emergency SOS',
    summary:
      'Knowing which channel to use when facing highway incidents or life-safety emergencies.',
    details: [
      'Use "Report Incident" for tyre punctures, mechanical failures, roadblock detours, or documentation disputes.',
      `An incident report is recorded when ${APP_CONFIG.BRAND_NAME} confirms it. Contact fleet operations directly for urgent help; no response time is guaranteed here.`,
      `In an immediate emergency, open the 112 dialer and complete the call. The separate ${APP_CONFIG.BRAND_NAME} fleet alert requires a connected session and only confirms an inbox record.`,
    ],
    relatedRoute: '/(app)/incident/report',
    relatedRouteLabel: 'REPORT AN INCIDENT →',
  },
  {
    id: 'top-kyc-06',
    category: 'kyc_account',
    categoryLabel: 'KYC & Account',
    title: 'Driver KYC Gating & Verification Rules',
    summary:
      'Why verified KYC credentials are required to initiate corridor transport.',
    details: [
      'Submit the required driver and vehicle documents for independent manual review. Manual approval does not verify government or issuer authenticity.',
      'Unverified drivers can inspect assigned manifests, but corridor transitions remain dispatch-locked.',
      'To update documents, open the KYC Verification screen from your profile.',
    ],
    relatedRoute: '/(app)/kyc',
    relatedRouteLabel: 'MANAGE KYC VERIFICATION →',
  },
];

export class MockLocalHelpRepository implements IHelpRepository {
  private async getActiveDriverId(): Promise<string | null> {
    return AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
  }

  async getHelpTopics(
    category?: HelpTopicCategory,
  ): Promise<Result<HelpTopic[]>> {
    await StorageManager.simulateLatency();
    if (!category) {
      return createSuccess(SEEDED_HELP_TOPICS);
    }
    const filtered = SEEDED_HELP_TOPICS.filter((t) => t.category === category);
    return createSuccess(filtered);
  }

  async getHelpTopicById(id: string): Promise<Result<HelpTopic>> {
    await StorageManager.simulateLatency();
    const topic = SEEDED_HELP_TOPICS.find((t) => t.id === id);
    if (!topic) {
      return createError<HelpTopic>(
        'ERR_TOPIC_NOT_FOUND',
        `Help topic ${id} not found.`,
      );
    }
    return createSuccess(topic);
  }

  async getSupportContacts(): Promise<Result<SupportContact[]>> {
    await StorageManager.simulateLatency();

    const contacts: SupportContact[] = [];
    const driverId = await this.getActiveDriverId();

    // 1. Resolve Driver and Fleet Owner
    if (driverId) {
      const drivers =
        (await StorageManager.getItem<DriverProfile[]>(STORAGE_KEYS.DRIVERS)) ||
        [];
      const driver = drivers.find((d) => d.driverId === driverId);

      if (driver?.fleetOwnerName) {
        contacts.push({
          channelId: 'cnt-fleet-owner',
          type: 'fleet_operator',
          title: 'Assigned Fleet Operator',
          subtitle: driver.fleetOwnerName,
          contactPerson: 'Fleet Operations Dispatcher',
          phoneNumber: null, // No fabricated fleet telephone number
          isConfigured: false,
          unavailableReason:
            'Fleet dispatch phone not registered on driver profile',
          badgeLabel: 'FLEET DESK',
        });
      }
    }

    // 2. Resolve Active Trip & Shipment Contacts (Shipper & Consignee)
    if (driverId) {
      const trips =
        (await StorageManager.getItem<Trip[]>(STORAGE_KEYS.TRIPS)) || [];
      const activeTrip = trips.find(
        (t) =>
          t.driverId === driverId &&
          t.status !== 'delivered' &&
          t.status !== 'cancelled',
      );

      if (activeTrip?.shipmentId) {
        const shipments =
          (await StorageManager.getItem<Shipment[]>(STORAGE_KEYS.SHIPMENTS)) ||
          [];
        const shipment = shipments.find(
          (s) => s.shipmentId === activeTrip.shipmentId,
        );

        if (shipment) {
          // Shipper contact
          if (shipment.origin.contactPhone) {
            contacts.push({
              channelId: 'cnt-active-shipper',
              type: 'shipper_contact',
              title: 'Pickup Facility Incharge',
              subtitle: shipment.origin.name,
              contactPerson: shipment.origin.contactPerson,
              phoneNumber: shipment.origin.contactPhone,
              isConfigured: true,
              badgeLabel: 'VERIFIED SHIPPERS',
            });
          }

          // Consignee contact
          if (shipment.destination.contactPhone) {
            contacts.push({
              channelId: 'cnt-active-consignee',
              type: 'consignee_contact',
              title: 'Delivery Dock Incharge',
              subtitle: shipment.destination.name,
              contactPerson: shipment.destination.contactPerson,
              phoneNumber: shipment.destination.contactPhone,
              isConfigured: true,
              badgeLabel: 'VERIFIED RECEIVERS',
            });
          }
        }
      }
    }

    // 3. Central Platform Operations Desk (Explicitly unconfigured placeholder)
    contacts.push({
      channelId: 'cnt-platform-hotline',
      type: 'platform_desk',
      title: `${APP_CONFIG.BRAND_NAME} Platform Helpdesk`,
      subtitle: 'Central Carrier Support Hotline',
      phoneNumber: null,
      isConfigured: false,
      unavailableReason:
        'Central telephone hotline not configured by platform owner. No unverified numbers provided.',
      badgeLabel: 'PENDING CONFIG',
    });

    // 4. Emergency calling and connected fleet alert
    contacts.push({
      channelId: 'cnt-emergency-sos',
      type: 'emergency_sos',
      title: 'Emergency Highway SOS',
      subtitle: `Call 112 or 1033; separately alert your fleet through ${APP_CONFIG.BRAND_NAME}`,
      isConfigured: true,
      actionRoute: '/(app)/sos',
      badgeLabel: 'OPEN HELP',
    });

    return createSuccess(contacts);
  }

  async submitSupportRequest(
    req: Omit<
      LocalSupportRequest,
      'requestId' | 'createdAt' | 'syncStatus' | 'driverId'
    > & {
      driverId?: string;
    },
  ): Promise<Result<LocalSupportRequest>> {
    await StorageManager.simulateLatency();

    if (!req.subject || req.subject.trim().length < 5) {
      return createError<LocalSupportRequest>(
        'ERR_INVALID_SUBJECT',
        'Inquiry subject must be at least 5 characters long.',
      );
    }

    if (!req.description || req.description.trim().length < 10) {
      return createError<LocalSupportRequest>(
        'ERR_INVALID_DESCRIPTION',
        'Inquiry description must be at least 10 characters long.',
      );
    }

    const driverId = await this.getActiveDriverId();
    if (!driverId) {
      return createError<LocalSupportRequest>(
        'ERR_DRIVER_SESSION_REQUIRED',
        'Sign in to save an assistance request on this device.',
      );
    }
    if (req.driverId && req.driverId !== driverId) {
      return createError<LocalSupportRequest>(
        'ERR_DRIVER_MISMATCH',
        'The active driver changed. Please reopen the help screen.',
      );
    }
    const now = new Date().toISOString();
    const requestId = `HLP-REQ-${Math.floor(1000 + Math.random() * 9000)}`;

    const newRequest: LocalSupportRequest = {
      requestId,
      driverId,
      tripId: req.tripId,
      category: req.category || 'general',
      subject: req.subject.trim(),
      description: req.description.trim(),
      createdAt: now,
      syncStatus: 'local',
    };

    const requests =
      (await StorageManager.getItem<LocalSupportRequest[]>(
        STORAGE_KEYS.SUPPORT_REQUESTS,
      )) || [];
    requests.unshift(newRequest);
    await StorageManager.setItem(STORAGE_KEYS.SUPPORT_REQUESTS, requests);

    return createSuccess(newRequest);
  }

  async getSupportRequests(): Promise<Result<LocalSupportRequest[]>> {
    await StorageManager.simulateLatency();
    const driverId = await this.getActiveDriverId();
    if (!driverId) return createSuccess([]);
    const requests =
      (await StorageManager.getItem<LocalSupportRequest[]>(
        STORAGE_KEYS.SUPPORT_REQUESTS,
      )) || [];

    const filtered = requests.filter((r) => r.driverId === driverId);
    return createSuccess(filtered);
  }
}

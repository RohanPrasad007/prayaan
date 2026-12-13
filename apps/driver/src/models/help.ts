/**
 * Help and Support Domain Models (Version 5.2 - D18)
 * Standardizes operational guidance topics, verified contact channels,
 * and local support request records.
 */

export type HelpTopicCategory =
  | 'trip_lifecycle'
  | 'checklists_weighbridge'
  | 'eway_bill'
  | 'kyc_account'
  | 'offline_sync'
  | 'breakdown_sos';

export interface HelpTopic {
  id: string;
  category: HelpTopicCategory;
  categoryLabel: string;
  title: string;
  summary: string;
  details: string[];
  relatedRoute?: string;
  relatedRouteLabel?: string;
}

export type SupportContactType =
  | 'fleet_operator'
  | 'shipper_contact'
  | 'consignee_contact'
  | 'platform_desk'
  | 'emergency_sos';

export interface SupportContact {
  channelId: string;
  type: SupportContactType;
  title: string;
  subtitle: string;
  contactPerson?: string;
  phoneNumber?: string | null;
  isConfigured: boolean;
  unavailableReason?: string;
  badgeLabel?: string;
  actionRoute?: string;
}

export interface SupportRequest {
  requestId: string;
  clientRequestId?: string;
  driverId: string;
  tripId?: string;
  category: string;
  subject: string;
  description: string;
  createdAt: string;
  syncStatus: 'local' | 'confirmed';
  status?: string;
}

export interface LocalSupportRequest extends SupportRequest {
  syncStatus: 'local';
}

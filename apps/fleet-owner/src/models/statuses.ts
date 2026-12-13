/**
 * PRD 0.11: Centralized Status Definitions & Metadata
 *
 * Requirements:
 * 1. Centralized rather than scattered arbitrary strings across pages.
 * 2. Separation of stored machine values from user-facing UI labels.
 * 3. Safe fallback handling so unknown or undefined status values never break rendering.
 * 4. Prepares mapping between local states and canonical backend contracts (docs/apps/fleet-owner/data-model.md).
 */

import { ChipVariant } from '../components/common/Badge';
import { BRAND_CONFIG } from '@/config/brand';

export interface StatusDescriptor<T extends string = string> {
  value: T;
  label: string; // Human-readable UI text (e.g. "Ack overdue")
  badgeText: string; // Uppercase badge text with glyph (e.g. "✕ ACK OVERDUE")
  variant: ChipVariant; // Variant G token: 'success' | 'warning' | 'error' | 'info' | 'new'
  className: string; // Tailwind styling matching Variant G Industrial spec
  description?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. TRANSPORT REQUEST STATUSES
// ─────────────────────────────────────────────────────────────────────────────
export const TRANSPORT_REQUEST_STATUSES = {
  NEW: 'NEW',
  REVIEWING: 'REVIEWING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
} as const;

export type TransportRequestStatusKey = keyof typeof TRANSPORT_REQUEST_STATUSES;

export const REQUEST_STATUS_DESCRIPTORS: Record<string, StatusDescriptor> = {
  NEW: {
    value: 'NEW',
    label: 'New request',
    badgeText: 'NEW',
    variant: 'new',
    className: 'bg-[#FBE5DA] border-rust text-[#8F2F06]',
    description: 'Awaiting review and initial carrier decision.',
  },
  REVIEWING: {
    value: 'REVIEWING',
    label: 'Under review',
    badgeText: 'REVIEWING',
    variant: 'info',
    className: 'bg-[#EDE6DF] border-ink text-ink',
    description: 'Under review by fleet dispatcher.',
  },
  ACCEPTED: {
    value: 'ACCEPTED',
    label: 'Accepted',
    badgeText: '✓ ACCEPTED',
    variant: 'success',
    className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
    description:
      'Accepted by fleet owner. Ready for vehicle & driver assignment.',
  },
  REJECTED: {
    value: 'REJECTED',
    label: 'Rejected',
    badgeText: '✕ REJECTED',
    variant: 'error',
    className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
    description: 'Declined by fleet owner.',
  },
  EXPIRED: {
    value: 'EXPIRED',
    label: 'Expired',
    badgeText: 'EXPIRED',
    variant: 'info',
    className: 'bg-[#EDE6DF] border-line text-ink-muted',
    description: 'Request exceeded decision deadline.',
  },
  CANCELLED: {
    value: 'CANCELLED',
    label: 'Cancelled',
    badgeText: '✕ CANCELLED',
    variant: 'error',
    className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
    description: 'Cancelled by shipper before assignment.',
  },
};

export const UNKNOWN_STATUS_DESCRIPTOR: StatusDescriptor = {
  value: 'UNKNOWN',
  label: 'Unknown status',
  badgeText: 'UNKNOWN',
  variant: 'info',
  className: 'bg-[#EDE6DF] border-line text-ink-muted',
  description: 'Unrecognized status value.',
};

export function resolveRequestStatus(status?: string | null): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const normalized = status.trim().toUpperCase();
  return (
    REQUEST_STATUS_DESCRIPTORS[normalized] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. ASSIGNMENT / TRIP STATUSES
// ─────────────────────────────────────────────────────────────────────────────
export const ASSIGNMENT_STATUSES = {
  AWAITING_ACK: 'AWAITING_ACK',
  ACK_OVERDUE: 'ACK_OVERDUE',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  IN_PROGRESS: 'IN_PROGRESS',
  DISCREPANCY: 'DISCREPANCY',
  COMPLETED: 'COMPLETED',
  REASSIGNED: 'REASSIGNED',
  CANCELLED: 'CANCELLED',
} as const;

export type AssignmentStatusKey = keyof typeof ASSIGNMENT_STATUSES;

export const ASSIGNMENT_STATUS_DESCRIPTORS: Record<string, StatusDescriptor> = {
  AWAITING_ACK: {
    value: 'AWAITING_ACK',
    label: 'Awaiting acknowledgement',
    badgeText: '◔ AWAITING ACK',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-[1.5px] border-amber-delay text-[#7A4306]',
    description:
      'Driver assigned; awaiting mobile acknowledgement within 1 hour.',
  },
  ACK_OVERDUE: {
    value: 'ACK_OVERDUE',
    label: 'Ack overdue',
    badgeText: '✕ ACK OVERDUE',
    variant: 'error',
    className:
      'bg-[#FBE3E1] border-[1.5px] border-red-interlock text-[#9B1313]',
    description:
      'Driver did not acknowledge within 1 hour window. Order is not cancelled.',
  },
  ACKNOWLEDGED: {
    value: 'ACKNOWLEDGED',
    label: 'Acknowledged',
    badgeText: '✓ ACKNOWLEDGED',
    variant: 'success',
    className: 'bg-[#E3F2E7] border-[1.5px] border-sage text-[#0F5C2B]',
    description: 'Driver confirmed assignment on mobile app.',
  },
  IN_PROGRESS: {
    value: 'IN_PROGRESS',
    label: 'In progress',
    badgeText: '⟳ IN PROGRESS',
    variant: 'new',
    className: 'bg-[#FBE5DA] border-[1.5px] border-rust text-[#8F2F06]',
    description: 'Vehicle is active on route.',
  },
  DISCREPANCY: {
    value: 'DISCREPANCY',
    label: 'Discrepancy',
    badgeText: '◔ DISCREPANCY',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-[1.5px] border-amber-delay text-[#7A4306]',
    description: 'Weight or quantity discrepancy reported during loading.',
  },
  COMPLETED: {
    value: 'COMPLETED',
    label: 'Completed',
    badgeText: '✓ COMPLETED',
    variant: 'success',
    className: 'bg-[#E3F2E7] border-[1.5px] border-sage text-[#0F5C2B]',
    description: 'Cargo delivered and POD acknowledged.',
  },
  REASSIGNED: {
    value: 'REASSIGNED',
    label: 'Reassigned',
    badgeText: 'REASSIGNED',
    variant: 'info',
    className: 'bg-[#EDE6DF] border-[1.5px] border-line text-ink-muted',
    description: 'Reassigned to another driver or vehicle.',
  },
  CANCELLED: {
    value: 'CANCELLED',
    label: 'Cancelled',
    badgeText: '✕ CANCELLED',
    variant: 'error',
    className:
      'bg-[#FBE3E1] border-[1.5px] border-red-interlock text-[#9B1313]',
    description: 'Assignment terminated.',
  },
};

// Map legacy ad-hoc strings (like "Ack overdue", "In progress") to canonical keys
const ASSIGNMENT_ALIASES: Record<string, string> = {
  'ACK OVERDUE': 'ACK_OVERDUE',
  'AWAITING ACK': 'AWAITING_ACK',
  'IN PROGRESS': 'IN_PROGRESS',
  DISCREPANCY: 'DISCREPANCY',
  COMPLETED: 'COMPLETED',
  REASSIGNED: 'REASSIGNED',
};

export function resolveAssignmentStatus(
  status?: string | null,
): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const rawUpper = status.trim().toUpperCase();
  const canonicalKey =
    ASSIGNMENT_ALIASES[rawUpper] || rawUpper.replace(/[\s-]/g, '_');
  return (
    ASSIGNMENT_STATUS_DESCRIPTORS[canonicalKey] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. VEHICLE AVAILABILITY & VERIFICATION STATUSES
// ─────────────────────────────────────────────────────────────────────────────
export const VEHICLE_AVAILABILITY_STATUSES = {
  AVAILABLE: 'AVAILABLE',
  ON_ASSIGNMENT: 'ON_ASSIGNMENT',
  UNAVAILABLE: 'UNAVAILABLE',
  MAINTENANCE: 'MAINTENANCE',
} as const;

export const VEHICLE_AVAILABILITY_DESCRIPTORS: Record<
  string,
  StatusDescriptor
> = {
  AVAILABLE: {
    value: 'AVAILABLE',
    label: 'Available',
    badgeText: '● AVAILABLE',
    variant: 'success',
    className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
    description: 'Vehicle is unassigned and ready for booking.',
  },
  ON_ASSIGNMENT: {
    value: 'ON_ASSIGNMENT',
    label: 'On assignment',
    badgeText: '⟳ ON ASSIGNMENT',
    variant: 'new',
    className: 'bg-[#FBE5DA] border-rust text-[#8F2F06]',
    description: 'Vehicle currently reserved or moving an active consignment.',
  },
  UNAVAILABLE: {
    value: 'UNAVAILABLE',
    label: 'Unavailable',
    badgeText: '— UNAVAILABLE',
    variant: 'info',
    className: 'bg-[#EDE6DF] border-line text-ink-muted',
    description: 'Marked unavailable by owner or compliance holds.',
  },
  MAINTENANCE: {
    value: 'MAINTENANCE',
    label: 'Maintenance',
    badgeText: '🔧 MAINTENANCE',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
    description: 'Vehicle undergoing repair or periodic service.',
  },
};

export const VEHICLE_VERIFICATION_STATUSES = {
  VERIFIED: 'VERIFIED',
  PENDING_REVIEW: 'PENDING_REVIEW',
  UPLOADED_AWAITING_REVIEW: 'UPLOADED_AWAITING_REVIEW',
  MISSING_RC: 'MISSING_RC',
  REJECTED: 'REJECTED',
} as const;

export const VEHICLE_VERIFICATION_DESCRIPTORS: Record<
  string,
  StatusDescriptor
> = {
  VERIFIED: {
    value: 'VERIFIED',
    label: 'Verified',
    badgeText: '✓ VERIFIED',
    variant: 'success',
    className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
    description: `Vehicle entity approved after independent ${BRAND_CONFIG.name} manual review; no issuer authenticity claim.`,
  },
  PENDING_REVIEW: {
    value: 'PENDING_REVIEW',
    label: 'Pending Admin Verification',
    badgeText: '◔ PENDING ADMIN VERIFICATION',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
    description:
      'Documents submitted; independent Admin entity approval required.',
  },
  UPLOADED_AWAITING_REVIEW: {
    value: 'UPLOADED_AWAITING_REVIEW',
    label: 'Uploaded — awaiting review',
    badgeText: '◔ AWAITING REVIEW',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
    description: 'Document upload received; awaiting review.',
  },
  MISSING_RC: {
    value: 'MISSING_RC',
    label: 'Missing RC',
    badgeText: '✕ MISSING RC',
    variant: 'error',
    className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
    description: 'Registration certificate not provided.',
  },
  REJECTED: {
    value: 'REJECTED',
    label: 'Rejected',
    badgeText: '✕ REJECTED',
    variant: 'error',
    className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
    description: 'Vehicle documents failed compliance checks.',
  },
};

export function resolveVehicleAvailability(
  status?: string | null,
): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const clean = status
    .replace(/^[●—⟳]\s*/, '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '_');
  return (
    VEHICLE_AVAILABILITY_DESCRIPTORS[clean] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

export function resolveVehicleVerification(
  status?: string | null,
): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const clean = status
    .replace(/^[✓✕◔]\s*/, '')
    .trim()
    .toUpperCase()
    .replace(/[\s—-]+/g, '_');
  return (
    VEHICLE_VERIFICATION_DESCRIPTORS[clean] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. DRIVER AVAILABILITY & KYC STATUSES
// ─────────────────────────────────────────────────────────────────────────────
export const DRIVER_AVAILABILITY_STATUSES = {
  AVAILABLE: 'AVAILABLE',
  ON_ASSIGNMENT: 'ON_ASSIGNMENT',
  OFF_DUTY: 'OFF_DUTY',
  SUSPENDED: 'SUSPENDED',
} as const;

export const DRIVER_AVAILABILITY_DESCRIPTORS: Record<string, StatusDescriptor> =
  {
    AVAILABLE: {
      value: 'AVAILABLE',
      label: 'Available',
      badgeText: '● AVAILABLE',
      variant: 'success',
      className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
      description: 'Driver available for trip assignment.',
    },
    ON_ASSIGNMENT: {
      value: 'ON_ASSIGNMENT',
      label: 'On assignment',
      badgeText: '⟳ ON ASSIGNMENT',
      variant: 'new',
      className: 'bg-[#FBE5DA] border-rust text-[#8F2F06]',
      description: 'Driver currently handling an active trip.',
    },
    OFF_DUTY: {
      value: 'OFF_DUTY',
      label: 'Off duty',
      badgeText: '— OFF DUTY',
      variant: 'info',
      className: 'bg-[#EDE6DF] border-line text-ink-muted',
      description: 'Driver off duty or on leave.',
    },
    SUSPENDED: {
      value: 'SUSPENDED',
      label: 'Suspended',
      badgeText: '✕ SUSPENDED',
      variant: 'error',
      className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
      description: 'Driver temporarily suspended by fleet owner.',
    },
  };

export const DRIVER_KYC_STATUSES = {
  VERIFIED: 'VERIFIED',
  PENDING_REVIEW: 'PENDING_REVIEW',
  UPLOADED_AWAITING_REVIEW: 'UPLOADED_AWAITING_REVIEW',
  REJECTED: 'REJECTED',
  NOT_UPLOADED: 'NOT_UPLOADED',
} as const;

export const DRIVER_KYC_DESCRIPTORS: Record<string, StatusDescriptor> = {
  VERIFIED: {
    value: 'VERIFIED',
    label: 'Verified',
    badgeText: '✓ VERIFIED',
    variant: 'success',
    className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
    description: `Driver entity approved after independent ${BRAND_CONFIG.name} manual review; no issuer authenticity claim.`,
  },
  PENDING_REVIEW: {
    value: 'PENDING_REVIEW',
    label: 'Pending Admin Verification',
    badgeText: '◔ PENDING ADMIN VERIFICATION',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
    description: 'KYC documents awaiting independent Admin approval.',
  },
  UPLOADED_AWAITING_REVIEW: {
    value: 'UPLOADED_AWAITING_REVIEW',
    label: 'Uploaded — awaiting review',
    badgeText: '◔ AWAITING REVIEW',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
    description: 'Documents received; pending compliance validation.',
  },
  REJECTED: {
    value: 'REJECTED',
    label: 'Rejected',
    badgeText: '✕ REJECTED',
    variant: 'error',
    className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
    description: 'Driver verification rejected.',
  },
  NOT_UPLOADED: {
    value: 'NOT_UPLOADED',
    label: 'Documents missing',
    badgeText: 'MISSING',
    variant: 'info',
    className: 'bg-[#EDE6DF] border-line text-ink-muted',
    description: 'No DL or KYC documents uploaded yet.',
  },
};

export function resolveDriverAvailability(
  status?: string | null,
): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const clean = status
    .replace(/^[●—⟳]\s*/, '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '_');
  return (
    DRIVER_AVAILABILITY_DESCRIPTORS[clean] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

export function resolveDriverKyc(status?: string | null): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const clean = status
    .replace(/^[✓✕◔]\s*/, '')
    .trim()
    .toUpperCase()
    .replace(/[\s—-]+/g, '_');
  return (
    DRIVER_KYC_DESCRIPTORS[clean] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. DOCUMENT VERIFICATION STATUSES
// ─────────────────────────────────────────────────────────────────────────────
export const DOCUMENT_STATUS_DESCRIPTORS: Record<string, StatusDescriptor> = {
  UPLOAD_PENDING: {
    value: 'UPLOAD_PENDING',
    label: 'Upload incomplete',
    badgeText: 'UPLOAD INCOMPLETE',
    className: 'bg-sand-canvas border-line text-ink',
    variant: 'warning',
    description: 'Bytes must finish uploading before independent review.',
  },
  MANUALLY_REVIEWED: {
    value: 'MANUALLY_REVIEWED',
    label: 'Manually reviewed',
    badgeText: 'MANUALLY REVIEWED',
    className: 'bg-sand-canvas border-line text-ink',
    variant: 'info',
    description: 'Human document inspection only; entity approval is separate.',
  },
  SUSPECTED_FORGERY: {
    value: 'SUSPECTED_FORGERY',
    label: 'Suspected forgery',
    badgeText: 'SUSPECTED FORGERY',
    className: 'bg-red-50 border-red-300 text-red-900',
    variant: 'error',
    description: 'Independent Admin resolution required.',
  },
  VERIFIED: {
    value: 'VERIFIED',
    label: 'Verified',
    badgeText: '✓ VERIFIED',
    variant: 'success',
    className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
    description: 'Document approved and compliant.',
  },
  PENDING_REVIEW: {
    value: 'PENDING_REVIEW',
    label: 'Pending Admin Verification',
    badgeText: '◔ PENDING ADMIN VERIFICATION',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
    description: 'Review in queue.',
  },
  UPLOADED_AWAITING_REVIEW: {
    value: 'UPLOADED_AWAITING_REVIEW',
    label: 'Uploaded — awaiting review',
    badgeText: '◔ AWAITING REVIEW',
    variant: 'warning',
    className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
    description: 'Upload successful, pending reviewer verification.',
  },
  REJECTED: {
    value: 'REJECTED',
    label: 'Rejected',
    badgeText: '✕ REJECTED',
    variant: 'error',
    className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
    description: 'Document rejected due to clarity or expiration.',
  },
  EXPIRED: {
    value: 'EXPIRED',
    label: 'Expired',
    badgeText: '✕ EXPIRED',
    variant: 'error',
    className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
    description: 'Validity expired. Renewal required.',
  },
  MISSING: {
    value: 'MISSING',
    label: 'Missing',
    badgeText: 'MISSING',
    variant: 'info',
    className: 'bg-[#EDE6DF] border-line text-ink-muted',
    description: 'Required document not yet submitted.',
  },
};

export function resolveDocumentStatus(
  status?: string | null,
): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const clean = status
    .trim()
    .toUpperCase()
    .replace(/[\s—-]+/g, '_');
  return (
    DOCUMENT_STATUS_DESCRIPTORS[clean] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. SUBSCRIPTION & PAYMENT STATUSES
// ─────────────────────────────────────────────────────────────────────────────
export const SUBSCRIPTION_STATUS_DESCRIPTORS: Record<string, StatusDescriptor> =
  {
    ACTIVE: {
      value: 'ACTIVE',
      label: 'Active',
      badgeText: '✓ ACTIVE',
      variant: 'success',
      className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
      description: 'Plan active; all fleet owner portals and tabs unlocked.',
    },
    TRIAL: {
      value: 'TRIAL',
      label: 'Trial active',
      badgeText: '◔ TRIAL',
      variant: 'warning',
      className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
      description: 'Trial period active.',
    },
    PENDING_PAYMENT: {
      value: 'PENDING_PAYMENT',
      label: 'Confirming payment',
      badgeText: '◔ CONFIRMING',
      variant: 'warning',
      className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
      description: 'Waiting for bank server confirmation.',
    },
    EXPIRED: {
      value: 'EXPIRED',
      label: 'Expired',
      badgeText: '✕ EXPIRED',
      variant: 'error',
      className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
      description: 'Subscription ended. Renew to unlock fleet operations.',
    },
    LOCKED: {
      value: 'LOCKED',
      label: 'Locked',
      badgeText: '✕ LOCKED',
      variant: 'error',
      className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
      description: 'Navigation locked until plan subscription is active.',
    },
    CANCELLED: {
      value: 'CANCELLED',
      label: 'Cancelled',
      badgeText: 'CANCELLED',
      variant: 'info',
      className: 'bg-[#EDE6DF] border-line text-ink-muted',
      description: 'Plan cancelled by owner.',
    },
  };

export function resolveSubscriptionStatus(
  status?: string | null,
): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const clean = status.trim().toUpperCase().replace(/[\s-]/g, '_');
  return (
    SUBSCRIPTION_STATUS_DESCRIPTORS[clean] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

export const TRANSACTION_STATUS_DESCRIPTORS: Record<string, StatusDescriptor> =
  {
    CONFIRMED: {
      value: 'CONFIRMED',
      label: 'Confirmed',
      badgeText: '✓ CONFIRMED',
      variant: 'success',
      className: 'bg-[#E3F2E7] border-sage text-[#0F5C2B]',
      description: 'Payment verified and recorded by server.',
    },
    PENDING: {
      value: 'PENDING',
      label: 'Confirming',
      badgeText: '◔ CONFIRMING',
      variant: 'warning',
      className: 'bg-[#FCF0D2] border-amber-delay text-[#7A4306]',
      description: 'Processing transaction.',
    },
    FAILED: {
      value: 'FAILED',
      label: 'Failed',
      badgeText: '✕ FAILED',
      variant: 'error',
      className: 'bg-[#FBE3E1] border-red-interlock text-[#9B1313]',
      description: 'No charge confirmed. You can try again.',
    },
  };

export function resolveTransactionStatus(
  status?: string | null,
): StatusDescriptor {
  if (!status) return UNKNOWN_STATUS_DESCRIPTOR;
  const clean = status.trim().toUpperCase();
  return (
    TRANSACTION_STATUS_DESCRIPTORS[clean] || {
      ...UNKNOWN_STATUS_DESCRIPTOR,
      value: status,
      label: status,
      badgeText: status.toUpperCase(),
    }
  );
}

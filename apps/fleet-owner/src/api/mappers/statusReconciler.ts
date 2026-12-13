import {
  VehicleAvailabilityStatus,
  VehicleVerificationStatus,
  TransportRequestStatus,
  AssignmentStatus,
  DriverAvailabilityStatus,
  DriverKycStatus,
  DocumentVerificationStatus,
  SubscriptionStatus,
} from '@/models';

/**
 * Status Reconciler & Canonical Normalization (PRD 6.14)
 *
 * Guarantees that:
 * 1. Database and API status representations are mapped cleanly to domain status unions.
 * 2. Unknown or future backend status additions fail closed to safe fallback states.
 * 3. Frontend action states map back to agreed database enum values.
 */
export class StatusReconciler {
  // Vehicle Availability Statuses
  static reconcileVehicleStatus(
    raw: string | null | undefined,
  ): VehicleAvailabilityStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'AVAILABLE':
      case 'FREE':
      case 'IDLE':
        return 'AVAILABLE';
      case 'ON_ASSIGNMENT':
      case 'ASSIGNED':
      case 'IN_TRANSIT':
      case 'BUSY':
        return 'ON_ASSIGNMENT';
      case 'MAINTENANCE':
      case 'REPAIR':
      case 'WORKSHOP':
        return 'MAINTENANCE';
      case 'UNAVAILABLE':
      case 'INACTIVE':
      default:
        return 'UNAVAILABLE';
    }
  }

  // Vehicle Verification Statuses
  static reconcileVehicleVerification(
    raw: string | null | undefined,
  ): VehicleVerificationStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'VERIFIED':
      case 'APPROVED':
        return 'VERIFIED';
      case 'DEMO':
      case 'MANUAL_REVIEW':
      case 'PENDING_REVIEW':
      case 'PENDING':
        return 'PENDING_REVIEW';
      case 'UPLOADED_AWAITING_REVIEW':
      case 'AWAITING_REVIEW':
        return 'UPLOADED_AWAITING_REVIEW';
      case 'MISSING_RC':
      case 'RC_MISSING':
      case 'UNVERIFIED':
        return 'MISSING_RC';
      case 'REJECTED':
      case 'DECLINED':
      default:
        return 'REJECTED';
    }
  }

  // Transport Request Statuses
  static reconcileRequestStatus(
    raw: string | null | undefined,
  ): TransportRequestStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'NEW':
      case 'OPEN':
      case 'OPEN_POOL':
      case 'PENDING':
      case 'PENDING_ACCEPTANCE':
        return 'NEW';
      case 'REVIEWING':
      case 'UNDER_REVIEW':
        return 'REVIEWING';
      case 'ACCEPTED':
      case 'CONFIRMED':
      case 'ASSIGNED':
      case 'ALLOCATED':
        return 'ACCEPTED';
      case 'REJECTED':
      case 'DECLINED':
        return 'REJECTED';
      case 'EXPIRED':
      case 'TIMED_OUT':
        return 'EXPIRED';
      case 'CANCELLED':
        return 'CANCELLED';
      default:
        return 'EXPIRED';
    }
  }

  // Driver Availability Statuses
  static reconcileDriverStatus(
    raw: string | null | undefined,
  ): DriverAvailabilityStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'PENDING_ACTIVATION':
      case 'PENDING':
        return 'PENDING_ACTIVATION';
      case 'ACTIVE':
      case 'AVAILABLE':
      case 'ON_DUTY':
        return 'AVAILABLE';
      case 'ON_ASSIGNMENT':
      case 'ON_TRIP':
      case 'ASSIGNED':
      case 'DRIVING':
        return 'ON_ASSIGNMENT';
      case 'OFF_DUTY':
      case 'INACTIVE':
        return 'OFF_DUTY';
      case 'SUSPENDED':
        return 'SUSPENDED';
      default:
        return 'OFF_DUTY';
    }
  }

  // Driver KYC Statuses
  static reconcileDriverKyc(raw: string | null | undefined): DriverKycStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'VERIFIED':
      case 'APPROVED':
        return 'VERIFIED';
      case 'DEMO':
      case 'SUBMITTED':
      case 'MANUAL_REVIEW':
      case 'PENDING_REVIEW':
        return 'PENDING_REVIEW';
      case 'UPLOADED_AWAITING_REVIEW':
      case 'PENDING':
        return 'UPLOADED_AWAITING_REVIEW';
      case 'REJECTED':
        return 'REJECTED';
      case 'NOT_UPLOADED':
      case 'UNVERIFIED':
      default:
        return 'NOT_UPLOADED';
    }
  }

  // Assignment Statuses
  static reconcileAssignmentStatus(
    raw: string | null | undefined,
  ): AssignmentStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'PENDING_ACK':
      case 'AWAITING_ACK':
      case 'ASSIGNED':
      case 'DISPATCHED':
        return 'AWAITING_ACK';
      case 'ACK_OVERDUE':
        return 'ACK_OVERDUE';
      case 'ACKNOWLEDGED':
      case 'ACCEPTED':
        return 'ACKNOWLEDGED';
      case 'IN_PROGRESS':
      case 'EN_ROUTE':
      case 'AT_ORIGIN':
      case 'AT_PICKUP':
      case 'LOADING':
      case 'IN_TRANSIT':
      case 'LINEHAUL':
        return 'IN_PROGRESS';
      case 'DISCREPANCY':
        return 'DISCREPANCY';
      case 'COMPLETED':
      case 'DELIVERED':
        return 'COMPLETED';
      case 'REASSIGNED':
        return 'REASSIGNED';
      case 'CANCELLED':
        return 'CANCELLED';
      default:
        return 'CANCELLED';
    }
  }

  // Document Verification Statuses
  static reconcileDocumentVerification(
    raw: string | null | undefined,
  ): DocumentVerificationStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'VERIFIED':
      case 'APPROVED':
      case 'DEMO_VERIFIED':
        return 'VERIFIED';
      case 'PENDING_REVIEW':
      case 'IN_REVIEW':
        return 'PENDING_REVIEW';
      case 'UPLOADED_AWAITING_REVIEW':
      case 'UPLOADED':
      case 'UPLOAD_PENDING':
      case 'PENDING':
        return 'UPLOADED_AWAITING_REVIEW';
      case 'REJECTED':
      case 'REJECT':
        return 'REJECTED';
      case 'EXPIRED':
        return 'EXPIRED';
      case 'MISSING':
      default:
        return 'MISSING';
    }
  }

  // Subscription Statuses
  static reconcileSubscriptionStatus(
    raw: string | null | undefined,
  ): SubscriptionStatus {
    const val = (raw || '').toUpperCase().trim();
    switch (val) {
      case 'ACTIVE':
      case 'ACTIVE_DEMO':
      case 'PAID':
        return 'ACTIVE';
      case 'TRIAL':
      case 'PROBATION':
        return 'TRIAL';
      case 'EXPIRED':
      case 'LAPSED':
        return 'EXPIRED';
      case 'CANCELLED':
      case 'TERMINATED':
        return 'CANCELLED';
      case 'LOCKED':
      case 'SUSPENDED':
      default:
        return 'LOCKED';
    }
  }
}

import {
  transportRequestRepository,
  TransportRequestRepository,
  ownerRepository,
} from '@/repositories';
import { TransportRequest, TransportRequestStatus } from '@/models';
import {
  OperationFeedback,
  createErrorFeedback,
  executeSafeOperation,
} from './operationFeedback';

export interface TransportRequestFilter {
  status?: TransportRequestStatus | 'ALL';
  search?: string;
}

export interface RequestSummary {
  total: number;
  newCount: number;
  reviewingCount: number;
  acceptedCount: number;
  rejectedCount: number;
}

/**
 * Transport Request Domain Service (PRD 0.16)
 *
 * Responsibilities:
 * - Queries and filters incoming transport requests by route, status, or search query.
 * - Manages shipper request evaluations, quotes, and state transitions (Accept/Reject).
 * - Computes aggregated metrics for dashboards and navigation badges.
 */
export class TransportRequestService {
  constructor(private repo: TransportRequestRepository = transportRequestRepository) {}

  /**
   * Retrieves all transport requests matching optional filter criteria and current workspace (PRD 1.7).
   *
   * Input: Optional status filter and search query.
   * Output: Array of TransportRequest records.
   */
  async listRequests(filters?: TransportRequestFilter): Promise<TransportRequest[]> {
    const currentWorkspaceId = ownerRepository.getCurrentWorkspaceId();
    let items = await this.repo.getAll();
    items = items.filter((r) => !r.ownerBusinessId || r.ownerBusinessId === currentWorkspaceId);

    if (filters?.status && filters.status !== 'ALL') {
      items = items.filter((r) => r.status === filters.status);
    }

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.displayRef.toLowerCase().includes(q) ||
          r.routeSummary.toLowerCase().includes(q) ||
          r.origin.locationName.toLowerCase().includes(q) ||
          r.destination.locationName.toLowerCase().includes(q) ||
          r.cargo.commodityName.toLowerCase().includes(q)
      );
    }

    return items;
  }

  /**
   * Finds a transport request by its unique identifier or reference.
   */
  async getRequestById(id: string): Promise<TransportRequest | null> {
    return this.repo.getById(id);
  }

  /**
   * Accepts an incoming transport request, setting status to ACCEPTED.
   *
   * Input: Valid request ID.
   * Output: Updated TransportRequest record with decidedAt timestamp.
   */
  async acceptRequest(id: string): Promise<TransportRequest> {
    return this.repo.accept(id);
  }

  /**
   * Accepts an incoming transport request with standardized operation feedback (PRD 0.17 & PRD 2.8).
   */
  async safeAcceptRequest(id: string): Promise<OperationFeedback<TransportRequest>> {
    const existing = await this.repo.getById(id);
    if (!existing) {
      return createErrorFeedback(`Transport request ${id} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    if (existing.status === 'ACCEPTED') {
      return createErrorFeedback(
        `Transport request ${existing.displayRef} is already accepted.`,
        { code: 'BUSINESS_CONFLICT' }
      );
    }

    if (existing.status === 'REJECTED') {
      return createErrorFeedback(
        `Cannot accept request: request ${existing.displayRef} has already been rejected.`,
        { code: 'BUSINESS_CONFLICT' }
      );
    }

    if (existing.status === 'CANCELLED' || existing.status === 'EXPIRED') {
      return createErrorFeedback(
        `Cannot accept request: request is ${existing.status}.`,
        { code: 'BUSINESS_CONFLICT' }
      );
    }

    return executeSafeOperation(
      'Accept transport request',
      () => this.repo.accept(id),
      (req) => `Transport request ${req.displayRef} accepted successfully.`
    );
  }

  /**
   * Rejects a transport request with an optional reason note.
   *
   * Input: Valid request ID and optional rejection explanation.
   * Output: Updated TransportRequest record with REJECTED status.
   */
  async rejectRequest(id: string, reason?: string): Promise<TransportRequest> {
    return this.repo.reject(id, reason);
  }

  /**
   * Rejects a transport request with standardized operation feedback (PRD 0.17 & PRD 2.9).
   */
  async safeRejectRequest(
    id: string,
    reason?: string
  ): Promise<OperationFeedback<TransportRequest>> {
    const existing = await this.repo.getById(id);
    if (!existing) {
      return createErrorFeedback(`Transport request ${id} not found.`, {
        code: 'NOT_FOUND',
      });
    }

    if (existing.status === 'ACCEPTED') {
      return createErrorFeedback(
        `Cannot reject request ${existing.displayRef}: already accepted and committed to shipper.`,
        { code: 'BUSINESS_CONFLICT' }
      );
    }

    if (existing.status === 'REJECTED') {
      return createErrorFeedback(
        `Transport request ${existing.displayRef} is already rejected.`,
        { code: 'BUSINESS_CONFLICT' }
      );
    }

    if (!reason || reason.trim().length < 3 || reason.trim().length > 500) {
      return createErrorFeedback(
        'Please provide a valid rejection reason.',
        {
          code: 'VALIDATION_ERROR',
          fieldErrors: { reason: 'Rejection reason must be 3–500 characters.' },
        }
      );
    }

    return executeSafeOperation(
      'Reject transport request',
      () => this.repo.reject(id, reason.trim()),
      (req) => `Transport request ${req.displayRef} rejected.`
    );
  }

  /**
   * Creates a new transport request record (used in demo scenarios and quotes).
   */
  async createRequest(data: Partial<TransportRequest>): Promise<TransportRequest> {
    return this.repo.create(data);
  }

  /**
   * Creates a new transport request with standardized operation feedback (PRD 0.17).
   */
  async safeCreateRequest(
    data: Partial<TransportRequest>
  ): Promise<OperationFeedback<TransportRequest>> {
    if (!data.routeSummary && (!data.origin || !data.destination)) {
      return createErrorFeedback('Origin and destination routes are required.', {
        code: 'VALIDATION_ERROR',
        fieldErrors: { route: 'Required' },
      });
    }

    return executeSafeOperation(
      'Create transport request',
      () => this.repo.create(data),
      (req) => `Transport request ${req.displayRef} created successfully.`
    );
  }

  /**
   * Aggregates request counts by lifecycle status for current workspace (PRD 1.11).
   * Accepts optional preloadedItems to avoid duplicate database/network queries.
   */
  async getRequestSummary(preloadedItems?: TransportRequest[]): Promise<RequestSummary> {
    const all = preloadedItems ?? (await this.listRequests());
    return {
      total: all.length,
      newCount: all.filter((r) => r.status === 'NEW').length,
      reviewingCount: all.filter((r) => r.status === 'REVIEWING').length,
      acceptedCount: all.filter((r) => r.status === 'ACCEPTED').length,
      rejectedCount: all.filter((r) => r.status === 'REJECTED').length,
    };
  }
}

export const transportRequestService = new TransportRequestService();


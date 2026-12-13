import {
  poolingRepository,
  PoolingRepository,
  INVALID_FIT_CONSIGNMENT,
} from '@/repositories/pooling.repository';
import {
  PoolingScenario,
  ConsignmentItem,
  PoolingRejectionRecord,
} from '@/models';
import {
  OperationFeedback,
  createErrorFeedback,
  executeSafeOperation,
} from './operationFeedback';

/**
 * Pooling & Multi-leg Allocation Service (PRD 5.1–5.8).
 *
 * Enforces local demo rules pending backend alignment:
 * 1. Dedicated FTL is never pooled.
 * 2. Multi-leg cost allocation follows actual route legs.
 * 3. Fit calculation validates weight and volume separately.
 */
export class PoolingService {
  constructor(private repo: PoolingRepository = poolingRepository) {}

  /**
   * Retrieves current active pooling scenario.
   */
  async getScenario(): Promise<PoolingScenario> {
    return this.repo.getScenario();
  }

  /**
   * Evaluates fit for a consignment onto a specified truck (PRD 5.4).
   */
  async checkFit(params: {
    truckId: string;
    consignment: ConsignmentItem;
  }): Promise<PoolingRejectionRecord> {
    return this.repo.evaluateFit(params);
  }

  /**
   * Safe evaluation with standardized feedback (PRD 0.17).
   */
  async safeCheckFit(params: {
    truckId: string;
    consignment: ConsignmentItem;
  }): Promise<OperationFeedback<PoolingRejectionRecord>> {
    if (!params.truckId) {
      return createErrorFeedback('Target truck must be selected for fit check.', {
        code: 'VALIDATION_ERROR',
      });
    }

    return executeSafeOperation(
      'Evaluate pooling fit',
      () => this.repo.evaluateFit(params),
      (res) =>
        res.isEligible
          ? `Consignment ${res.consignment.displayRef} fits ${res.targetTruckDisplayRef}.`
          : `Invalid fit rejected: ${res.consignment.displayRef} cannot join ${res.targetTruckDisplayRef}.`
    );
  }

  /**
   * Resets pooling scenario to pristine seed state (PRD 5.7).
   */
  async resetScenario(): Promise<PoolingScenario> {
    return this.repo.resetScenario();
  }

  /**
   * Safe scenario reset with feedback banner.
   */
  async safeResetScenario(): Promise<OperationFeedback<PoolingScenario>> {
    return executeSafeOperation(
      'Reset pooling scenario',
      () => this.repo.resetScenario(),
      () => 'Pooling scenario restored to pristine 2-truck / 3-consignment demo state.'
    );
  }

  /**
   * Helper returning the pre-configured invalid candidate (C4) for demo simulation.
   */
  getInvalidFitCandidate(): ConsignmentItem {
    return INVALID_FIT_CONSIGNMENT;
  }
}

export const poolingService = new PoolingService();

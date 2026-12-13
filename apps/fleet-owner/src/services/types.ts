/**
 * Standard Service Layer Contracts & Types (PRD 0.16 & PRD 0.17)
 *
 * Guarantees predictable inputs, outputs, and operational feedback across all domain services.
 */

export type {
  OperationFeedback,
  OperationErrorCode,
} from './operationFeedback';

export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  code?: string;
  timestamp: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}



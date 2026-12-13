/**
 * Standard Operation Feedback Contract & Executor (PRD 0.17)
 *
 * Guarantees consistent local operation result handling across all domain services:
 * - Standardized success & error structures with human-readable messages.
 * - Validation field error mappings.
 * - Safe operation execution wrapper with automatic exception containment.
 * - No automatic mutation retry; an unconfirmed server outcome still needs readback.
 */

import { ApiError } from '@/api/client/apiError';
import { ValidationError } from '@/repositories/errors';
export type OperationErrorCode =
  | 'VEHICLE_REGISTRATION_EXISTS'
  | 'FORBIDDEN'
  | 'NOT_PROVISIONED'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'SUCCESS'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'BUSINESS_CONFLICT'
  | 'UNAUTHORIZED'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_CANCELLED'
  | 'SUBSCRIPTION_REQUIRED'
  | 'UNKNOWN_ERROR';

export interface OperationFeedback<T = unknown> {
  success: boolean;
  data?: T;
  message: string;
  error?: string;
  code: OperationErrorCode;
  fieldErrors?: Record<string, string>;
  backendCode?: string;
  requestId?: string;
  timestamp: string;
}

/**
 * Creates a standardized successful operation feedback result.
 */
export function createSuccessFeedback<T>(
  data: T,
  message: string,
): OperationFeedback<T> {
  return {
    success: true,
    data,
    message,
    code: 'SUCCESS',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Creates a standardized failed operation feedback result.
 */
export function createErrorFeedback<T = unknown>(
  error: string,
  options?: {
    code?: OperationErrorCode;
    fieldErrors?: Record<string, string>;
    message?: string;
    data?: T;
  },
): OperationFeedback<T> {
  return {
    success: false,
    data: options?.data,
    message: options?.message || error,
    error,
    code: options?.code || 'UNKNOWN_ERROR',
    fieldErrors: options?.fieldErrors,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Executes a service operation safely, ensuring all errors are captured into a consistent
 * OperationFeedback contract and never bubble up as unhandled promise rejections.
 *
 * @param operationName Descriptive label of the operation
 * @param action Async callback executing the repository or service mutation
 * @param successMessage Optional custom success message or dynamic message builder
 */
export async function executeSafeOperation<T>(
  operationName: string,
  action: () => Promise<T>,
  successMessage?: string | ((data: T) => string),
): Promise<OperationFeedback<T>> {
  try {
    const result = await action();
    const msg =
      typeof successMessage === 'function'
        ? successMessage(result)
        : successMessage || `${operationName} completed successfully.`;
    return createSuccessFeedback(result, msg);
  } catch (err: unknown) {
    return operationFailure<T>(err, operationName);
  }
}

/** Preserve structured transport/validation errors before legacy message classification. */
export function operationFailure<T = unknown>(
  err: unknown,
  operationName = 'operation',
): OperationFeedback<T> {
  if (err instanceof ApiError) {
    const generic =
      (err.code === 'UNKNOWN_ERROR' &&
        ![
          'ROUTE_SAVE_UNCONFIRMED',
          'ROUTE_GEOMETRY_UNAVAILABLE',
          'ROUTE_GEOMETRY_INVALID',
          'ROUTE_GEOMETRY_TOO_LARGE',
          'ROUTING_BUDGET_EXHAUSTED',
          'ROUTING_PROVIDER_THROTTLED',
          'ROUTING_PROVIDER_UNAVAILABLE',
        ].includes(err.backendCode || '')) ||
      err.message === 'Resource conflict';
    const message = generic
      ? 'This operation could not be completed. Refresh the current record and retry; contact support if it continues.'
      : err.message;
    return {
      ...createErrorFeedback<T>(message, {
        code: err.code,
        fieldErrors: err.fieldErrors,
      }),
      backendCode: err.backendCode,
      requestId: err.requestId,
    };
  }
  if (err instanceof ValidationError)
    return createErrorFeedback<T>(err.message, {
      code: 'VALIDATION_ERROR',
      fieldErrors: err.fieldErrors,
    });
  const error = err instanceof Error ? err : null;
  const errorText =
    error?.message ||
    `Could not complete ${operationName}. Refresh and retry; contact support if it continues.`;

  // Detect known business or validation error patterns
  let code: OperationErrorCode = 'UNKNOWN_ERROR';
  if (errorText.toLowerCase().includes('not found')) {
    code = 'NOT_FOUND';
  } else if (
    errorText.toLowerCase().includes('invalid') ||
    errorText.toLowerCase().includes('required') ||
    errorText.toLowerCase().includes('must')
  ) {
    code = 'VALIDATION_ERROR';
  } else if (
    errorText.toLowerCase().includes('active assignment') ||
    errorText.toLowerCase().includes('cannot change') ||
    errorText.toLowerCase().includes('conflict') ||
    errorText.toLowerCase().includes('already')
  ) {
    code = 'BUSINESS_CONFLICT';
  } else if (
    errorText.toLowerCase().includes('payment') ||
    errorText.toLowerCase().includes('charge')
  ) {
    code = 'PAYMENT_FAILED';
  }

  const message =
    code === 'UNKNOWN_ERROR'
      ? 'This operation could not be completed. Refresh the current record and retry; contact support if it continues.'
      : errorText;
  return createErrorFeedback<T>(message, {
    code,
    message,
  });
}

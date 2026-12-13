/**
 * Common operational primitives and error handling types
 */

export type SyncStatus = 'local' | 'pending' | 'syncing' | 'confirmed' | 'failed' | 'conflict' | 'unknown';

export interface FieldError {
  field: string;
  code: string;
  message: string;
}

export interface AppError {
  code: string;
  message: string;
  retryable: boolean;
  fieldErrors?: FieldError[];
  timestamp: string;
}

export type Result<T, E = AppError> =
  | { success: true; data: T; meta?: Record<string, unknown> }
  | { success: false; error: E };

export function createSuccess<T>(data: T, meta?: Record<string, unknown>): Result<T> {
  return { success: true, data, meta };
}

export function createError<T>(
  code: string,
  message: string,
  retryable = false,
  fieldErrors?: FieldError[]
): Result<T> {
  return {
    success: false,
    error: {
      code,
      message,
      retryable,
      fieldErrors,
      timestamp: new Date().toISOString(),
    },
  };
}


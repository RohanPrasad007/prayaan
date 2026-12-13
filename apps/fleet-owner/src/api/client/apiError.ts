export type ApiErrorCode =
  | 'VEHICLE_REGISTRATION_EXISTS'
  | 'VALIDATION_ERROR'
  | 'BUSINESS_CONFLICT'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_PROVISIONED'
  | 'PAYMENT_FAILED'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'UNKNOWN_ERROR';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly fieldErrors?: Record<string, string>;
  public readonly details?: any;
  public readonly requestId?: string;
  public readonly isNetworkError: boolean;
  public readonly backendCode?: string;

  constructor(params: {
    message: string;
    status?: number;
    code?: ApiErrorCode;
    fieldErrors?: Record<string, string>;
    details?: any;
    requestId?: string;
    isNetworkError?: boolean;
    backendCode?: string;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status ?? 500;
    this.code = params.code || 'UNKNOWN_ERROR';
    this.fieldErrors = params.fieldErrors;
    this.details = params.details;
    this.requestId = params.requestId;
    this.isNetworkError = Boolean(params.isNetworkError);
    this.backendCode = params.backendCode;

    // Maintains proper stack trace in V8 / modern JS engines
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }

  get isConflict(): boolean {
    return this.status === 409 || this.code === 'BUSINESS_CONFLICT';
  }

  get isAuthError(): boolean {
    return this.status === 401 || this.code === 'UNAUTHORIZED';
  }

  static fromResponse(status: number, data: any, requestId?: string): ApiError {
    const errorPayload = data?.error || data;
    const message =
      errorPayload?.message || `HTTP Request failed with status ${status}`;

    let code: ApiErrorCode = 'UNKNOWN_ERROR';
    if (status === 400) code = 'VALIDATION_ERROR';
    else if (status === 401) code = 'UNAUTHORIZED';
    else if (status === 403) code = 'FORBIDDEN';
    else if (status === 404) code = 'NOT_FOUND';
    else if (status === 409) code = 'BUSINESS_CONFLICT';
    else if (status >= 500) code = 'SERVER_ERROR';

    const backendCode = errorPayload?.code;
    if (isApiErrorCode(backendCode)) {
      code = backendCode;
    }

    const details = errorPayload?.details;
    const rawFieldErrors =
      errorPayload?.fieldErrors || errorPayload?.details?.fieldErrors;
    const fieldErrors =
      rawFieldErrors &&
      typeof rawFieldErrors === 'object' &&
      !Array.isArray(rawFieldErrors)
        ? Object.fromEntries(
            Object.entries(rawFieldErrors).filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === 'string' && Boolean(entry[1].trim()),
            ),
          )
        : undefined;
    const duplicate =
      status === 409 && backendCode === 'VEHICLE_REGISTRATION_EXISTS';

    return new ApiError({
      message: duplicate ? VEHICLE_REGISTRATION_MESSAGE : message,
      status,
      code,
      fieldErrors: duplicate
        ? { registrationNumber: VEHICLE_REGISTRATION_MESSAGE }
        : fieldErrors,
      details,
      backendCode: typeof backendCode === 'string' ? backendCode : undefined,
      requestId,
    });
  }

  static networkError(
    message = 'Network connection failed. Please check your internet connection.',
  ): ApiError {
    return new ApiError({
      message,
      status: 0,
      code: 'NETWORK_ERROR',
      isNetworkError: true,
    });
  }
}

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return (
    typeof value === 'string' &&
    [
      'VEHICLE_REGISTRATION_EXISTS',
      'VALIDATION_ERROR',
      'BUSINESS_CONFLICT',
      'NOT_FOUND',
      'UNAUTHORIZED',
      'FORBIDDEN',
      'NOT_PROVISIONED',
      'PAYMENT_FAILED',
      'NETWORK_ERROR',
      'SERVER_ERROR',
      'UNKNOWN_ERROR',
    ].includes(value)
  );
}

export const VEHICLE_REGISTRATION_MESSAGE =
  'This registration number is already registered. Check the number or contact support.';

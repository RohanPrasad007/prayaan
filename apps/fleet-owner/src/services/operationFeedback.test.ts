import { expect, it } from 'vitest';
import { ApiError, VEHICLE_REGISTRATION_MESSAGE } from '@/api/client/apiError';
import { ValidationError } from '@/repositories/errors';
import { executeSafeOperation, operationFailure } from './operationFeedback';
it('preserves explicit API classification, backend code, field errors and request ID', async () => {
  const error = ApiError.fromResponse(
    409,
    {
      error: {
        code: 'VEHICLE_REGISTRATION_EXISTS',
        message: 'Safe server copy',
        field: 'registrationNumber',
      },
    },
    'controlled-request',
  );
  const result = await executeSafeOperation('Register vehicle', async () => {
    throw error;
  });
  expect(result).toMatchObject({
    success: false,
    code: 'VEHICLE_REGISTRATION_EXISTS',
    backendCode: 'VEHICLE_REGISTRATION_EXISTS',
    requestId: 'controlled-request',
    message: VEHICLE_REGISTRATION_MESSAGE,
    fieldErrors: { registrationNumber: VEHICLE_REGISTRATION_MESSAGE },
  });
});
it('never infers a plate duplicate from unrelated conflict text and keeps network/server/auth classes', () => {
  for (const [status, code] of [
    [409, 'BUSINESS_CONFLICT'],
    [403, 'FORBIDDEN'],
    [500, 'SERVER_ERROR'],
  ] as const) {
    const result = operationFailure(
      ApiError.fromResponse(status, {
        error: { code: 'SOMETHING_ELSE', message: 'Resource conflict' },
      }),
    );
    expect(result.code).toBe(code);
    expect(result.fieldErrors).toBeUndefined();
    expect(result.message).toContain('Refresh');
  }
  expect(operationFailure(ApiError.networkError('Connection lost')).code).toBe(
    'NETWORK_ERROR',
  );
  expect(
    operationFailure(
      new ApiError({
        code: 'UNAUTHORIZED',
        message: 'Sign-in required',
        status: 401,
      }),
    ).code,
  ).toBe('UNAUTHORIZED');
});
it('retains structured validation and filters non-string API field errors', () => {
  expect(operationFailure(new Error('opaque internal failure'))).toMatchObject({
    code: 'UNKNOWN_ERROR',
    message: expect.stringContaining('contact support'),
  });
  expect(
    operationFailure(
      new ValidationError('Vehicle', 'Check entries', {
        registrationNumber: 'Invalid registration',
      }),
    ),
  ).toMatchObject({
    code: 'VALIDATION_ERROR',
    fieldErrors: { registrationNumber: 'Invalid registration' },
  });
  expect(
    ApiError.fromResponse(400, {
      error: {
        details: {
          fieldErrors: {
            registrationNumber: 'Valid text',
            bad: { nested: true },
            empty: '',
          },
        },
      },
    }).fieldErrors,
  ).toEqual({ registrationNumber: 'Valid text' });
});

it('keeps actionable routing failure and unknown-save guidance with support request ID', () => {
  const result = operationFailure(
    new ApiError({
      code: 'UNKNOWN_ERROR',
      backendCode: 'ROUTE_SAVE_UNCONFIRMED',
      requestId: 'route-request',
      message:
        'Route save outcome is unknown for trip trip-a. Refresh before retrying.',
    }),
  );
  expect(result).toMatchObject({
    success: false,
    backendCode: 'ROUTE_SAVE_UNCONFIRMED',
    requestId: 'route-request',
    message: expect.stringContaining('unknown for trip trip-a'),
  });
});

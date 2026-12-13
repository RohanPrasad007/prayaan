import { AsyncLocalStorage } from 'node:async_hooks';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { RequestHandler } from 'express';
import pino, { type DestinationStream, type Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { safeRequestId } from './request-id.js';

const requestContext = new AsyncLocalStorage<{ requestId: string }>();
const redact = {
  paths: [
    'authorization',
    'cookie',
    'set-cookie',
    'password',
    'otp',
    'token',
    '*.authorization',
    '*.cookie',
    '*.set-cookie',
    '*.password',
    '*.otp',
    '*.token',
    'req.headers.authorization',
    'req.headers.cookie',
    'res.headers.set-cookie',
  ],
  censor: '[Redacted]',
};

export function createApiLogger(
  destination?: DestinationStream,
  level = 'info',
): Logger {
  return pino({ name: 'vt-api', level, redact }, destination);
}

export const apiLogger = createApiLogger(
  undefined,
  process.env.NODE_ENV === 'test' ? 'silent' : 'info',
);

export function contextualLogger(): Logger {
  const requestId = requestContext.getStore()?.requestId;
  return requestId ? apiLogger.child({ requestId }) : apiLogger;
}

export function withRequestContext<T>(requestId: string, work: () => T): T {
  return requestContext.run({ requestId }, work);
}

function safeRequestSummary(
  request: IncomingMessage & { id?: string; route?: { path?: string } },
) {
  return {
    requestId: request.id,
    method: request.method,
  };
}

function routeTemplate(request: IncomingMessage): string {
  const path = (request as IncomingMessage & { route?: { path?: unknown } })
    .route?.path;
  return typeof path === 'string' ? path : 'unmatched';
}

export function createHttpLogger(logger: Logger = apiLogger) {
  return pinoHttp({
    logger,
    genReqId: (request: IncomingMessage, response: ServerResponse) => {
      const supplied = request.headers['x-request-id'];
      const id = safeRequestId(
        typeof supplied === 'string' ? supplied : undefined,
      );
      response.setHeader('X-Request-ID', id);
      return id;
    },
    wrapSerializers: false,
    serializers: {
      req: safeRequestSummary,
      res: (response: ServerResponse) => ({ statusCode: response.statusCode }),
      err: (error: Error) => ({ errorType: error.name }),
    },
    customSuccessObject: (request, _response, value) => ({
      ...value,
      route: routeTemplate(request),
    }),
    customErrorObject: (request, _response, _error, value) => ({
      ...value,
      route: routeTemplate(request),
    }),
    customLogLevel: (_request, response, error) =>
      error || response.statusCode >= 500
        ? 'error'
        : response.statusCode >= 400
          ? 'warn'
          : 'info',
  });
}

export const requestContextMiddleware: RequestHandler = (
  request,
  _response,
  next,
) => {
  withRequestContext(
    typeof request.id === 'string' ? request.id : safeRequestId(undefined),
    next,
  );
};

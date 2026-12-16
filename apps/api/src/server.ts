import { timingSafeEqual } from 'node:crypto';
import express, { type Express } from 'express';
import cors from 'cors';
import { withAuthRetryHeader } from './auth-response.js';
import { apiReference } from '@scalar/express-api-reference';
import { existsSync, readFileSync } from 'node:fs';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import { auth, vendorAuth, fleetAuth, driverAuth } from './auth.js';
import { apiLogger } from './logging.js';
import {
  config,
  isAllowedAppOrigin,
  isAllowedBrowserOrigin,
} from './config.js';
import { adminPool, authPool, pool } from './db.js';
import {
  runtimeReadiness,
  verifyRuntimeDatabase,
} from './runtime-preflight.js';
const ensureRuntimeReady = runtimeReadiness(async () => {
  try {
    await verifyRuntimeDatabase(pool);
  } catch {
    apiLogger.error(
      { code: 'RUNTIME_PREFLIGHT_FAILED' },
      'Runtime role or migration permission check failed',
    );
    throw new Error('Runtime preflight failed');
  }
});
import { authRequestHeaders, errorHandler, requireActor } from './http.js';
import businesses from './routes/businesses.js';
import appContext from './routes/app-context.js';
import { presentationLanguageMiddleware } from './presentation-language.js';
import catalogue from './routes/catalogue.js';
import orders from './routes/orders.js';
import fleet, { activationChallenge } from './routes/fleet.js';
import dispatch from './routes/dispatch.js';
import execution from './routes/execution.js';
import commercial from './routes/commercial.js';
import freight from './routes/freight.js';
import checkout from './routes/checkout.js';
import consignments from './routes/consignments.js';
import sellerDispatch from './routes/seller-dispatch.js';
import invoices from './routes/invoices.js';
import offers from './routes/offers.js';
import pooling from './routes/pooling.js';
import activePooling from './routes/active-pooling.js';
import poolStopExecution from './routes/pool-stop-execution.js';
import splitDelivery from './routes/split-delivery.js';
import media from './routes/media.js';
import carts from './routes/carts.js';
import references from './routes/references.js';
import incidents from './routes/incidents.js';
import orderDisputes from './routes/order-disputes.js';
import rfqs from './routes/rfqs.js';
import { processWorkerTick } from './worker.js';
import actionConfirmations from './action-confirmations.js';
import driverKyc from './routes/driver-kyc.js';
import demoEway from './routes/demo-eway.js';
import location from './routes/location.js';
import exceptions from './routes/exceptions.js';
import changeApprovals from './routes/change-approvals.js';
import documents from './routes/documents.js';
import verificationFeedback from './routes/verification-feedback.js';
import driverPush from './routes/driver-push.js';
import driverSupport from './routes/driver-support.js';
import { feedbackRouter } from './routes/feedback.js';
import platform from './routes/platform.js';
import directBank from './routes/direct-bank.js';
import partyEway from './routes/party-eway.js';
import listingMedia from './routes/listing-media.js';
import realtime from './routes/realtime.js';
import reviews from './routes/reviews.js';
import weightPolicy from './routes/weight-policy.js';
import documentPacket from './routes/document-packet.js';
import businessLocations from './routes/business-locations.js';
import destinationChanges from './routes/destination-changes.js';
import fleetCorridors from './routes/fleet-corridors.js';
import packingProfiles from './routes/packing-profiles.js';
import consignmentPacking from './routes/consignment-packing.js';
import weightAdjustments from './routes/weight-adjustments.js';
import { qstashTickUrl, verifyQstashTick } from './qstash-worker.js';
import { workerHeartbeatAlert } from './worker-heartbeat.js';
import { checkedEmailOtpResponse } from './email-otp-http.js';
import { createHttpLogger, requestContextMiddleware } from './logging.js';
import { turnstileChallengePage } from './turnstile-page.js';

export function createApp(): Express {
  const app = express();
  app.use(createHttpLogger(), requestContextMiddleware);
  app.disable('x-powered-by');
  // Includes auth and worker entrypoints: fail before any handler uses a stale
  // runtime. Test apps use injected database adapters, checked independently.
  if (config.NODE_ENV !== 'test') {
    app.use(async (_request, response, next) => {
      try {
        await ensureRuntimeReady();
        next();
      } catch {
        response.setHeader('Retry-After', '30');
        response.status(503).json({
          error: {
            code: 'RUNTIME_NOT_READY',
            message: 'Service temporarily unavailable',
          },
        });
      }
    });
  }
  // Actor-specific JSON must not produce conditional 304 responses from an
  // older browser cache, even if the caller sends If-None-Match.
  app.disable('etag');
  app.use(
    cors({
      origin: (origin, callback) =>
        callback(null, Boolean(origin && isAllowedBrowserOrigin(origin))),
      credentials: true,
      exposedHeaders: ['Retry-After', 'X-Retry-After', 'X-Request-ID'],
    }),
  );
  app.use(presentationLanguageMiddleware);
  app.use('/api/v1', (_request, response, next) => {
    // Every business response is actor-dependent; several contain short-lived
    // Storage URLs or private delivery and financial data.
    response.setHeader('Cache-Control', 'private, no-store');
    next();
  });
  app.use((request, _response, next) => {
    const normalized = authRequestHeaders(request.headers);
    if (normalized !== request.headers)
      request.headers.cookie = normalized.cookie;
    next();
  });
  app.post(
    '/api/auth/email-otp/send-verification-otp',
    express.json({ limit: '8kb' }),
    async (request, response, next) => {
      try {
        const headers = fromNodeHeaders(request.headers);
        // Express has parsed the JSON body; its serialized length may differ.
        headers.delete('content-length');
        const upstream = await checkedEmailOtpResponse(
          new Request(new URL(request.originalUrl, config.BETTER_AUTH_URL), {
            method: 'POST',
            headers,
            body: JSON.stringify(request.body),
          }),
          (authRequest) => auth.handler(authRequest),
        );
        response.status(upstream.status);
        for (const [name, value] of upstream.headers) {
          if (name !== 'set-cookie') response.setHeader(name, value);
        }
        response.setHeader('Cache-Control', 'no-store');
        const cookies = upstream.headers.getSetCookie();
        if (cookies.length) response.setHeader('Set-Cookie', cookies);
        response.send(Buffer.from(await upstream.arrayBuffer()));
      } catch (error) {
        next(error);
      }
    },
  );
  app.get('/api/auth/turnstile-challenge', (_request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    if (config.TURNSTILE_MODE !== 'enforce' || !config.TURNSTILE_SITE_KEY) {
      response.status(404).end();
      return;
    }
    const page = turnstileChallengePage(
      config.TURNSTILE_SITE_KEY,
      config.APP_NAME,
    );
    response.setHeader('Content-Security-Policy', page.contentSecurityPolicy);
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.type('html').send(page.html);
  });
  const scopedAuthOrigin =
    (scope: 'vendor' | 'fleet' | 'driver') =>
    (
      request: express.Request,
      response: express.Response,
      next: express.NextFunction,
    ) => {
      if (!isAllowedAppOrigin(scope, request.header('Origin'))) {
        response.status(403).json({
          error: {
            code: 'APP_ORIGIN_MISMATCH',
            message: `Use the current ${config.APP_NAME} app`,
          },
        });
        return;
      }
      next();
    };
  app.all(
    '/api/auth/vendor/*splat',
    scopedAuthOrigin('vendor'),
    toNodeHandler(withAuthRetryHeader(vendorAuth.handler)),
  );
  app.all(
    '/api/auth/fleet/*splat',
    scopedAuthOrigin('fleet'),
    toNodeHandler(withAuthRetryHeader(fleetAuth.handler)),
  );
  app.all(
    '/api/auth/driver/*splat',
    scopedAuthOrigin('driver'),
    toNodeHandler(withAuthRetryHeader(driverAuth.handler)),
  );
  app.all('/api/auth/*splat', toNodeHandler(withAuthRetryHeader(auth.handler)));
  app.post(
    '/internal/qstash/worker/tick',
    express.text({ type: () => true, limit: '1kb' }),
    async (request, response, next) => {
      response.setHeader('Cache-Control', 'no-store');
      if (
        !qstashTickUrl() ||
        !config.QSTASH_CURRENT_SIGNING_KEY ||
        !config.QSTASH_NEXT_SIGNING_KEY
      ) {
        response.status(404).end();
        return;
      }
      const body = typeof request.body === 'string' ? request.body : '';
      if (
        body ||
        !(await verifyQstashTick(
          request.header('Upstash-Signature') ?? '',
          body,
        ))
      ) {
        response.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Valid QStash signature required',
          },
        });
        return;
      }
      try {
        response.json({ data: await processWorkerTick() });
      } catch (error) {
        next(error);
      }
    },
  );
  app.use(express.json({ limit: '1mb' }));
  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.get('/openapi.json', (_request, response) => {
    response.setHeader('Cache-Control', 'public, max-age=300');
    const bundled = new URL('./openapi.json', import.meta.url);
    response
      .type('json')
      .send(
        readFileSync(
          existsSync(bundled)
            ? bundled
            : new URL('../../../docs/api/openapi.yaml', import.meta.url),
          'utf8',
        ),
      );
  });
  app.use('/reference', apiReference({ url: '/openapi.json' }));
  app.get('/ready', async (_request, response) => {
    try {
      await pool.query('select 1');
      response.json({ status: 'ready' });
    } catch {
      response.status(503).json({ status: 'unavailable' });
    }
  });
  const internalAuthorized = (
    request: express.Request,
    response: express.Response,
  ): boolean => {
    const secret = config.CRON_SECRET;
    if (!secret) {
      response.status(404).end();
      return false;
    }
    const expected = Buffer.from(`Bearer ${secret}`);
    const actual = Buffer.from(request.header('Authorization') ?? '');
    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      response.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Worker secret required' },
      });
      return false;
    }
    return true;
  };
  app.get('/internal/worker/tick', async (request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    if (!internalAuthorized(request, response)) return;
    try {
      response.json({ data: await processWorkerTick() });
    } catch (error) {
      next(error);
    }
  });
  app.get('/internal/status', async (request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    if (!internalAuthorized(request, response)) return;
    try {
      const started = performance.now();
      const result = await adminPool.query(
        `select
           (select count(*)::int from app.outbox_events where processed_at is null and dead_lettered_at is null) as outbox_pending,
           (select count(*)::int from app.outbox_events where dead_lettered_at is not null) as outbox_dead_lettered,
           (select count(*)::int from app.outbox_events where processed_at is null and dead_lettered_at is null
             and created_at<now()-interval '5 minutes') as outbox_delayed,
           (select count(*)::int from app.milestone_email_deliveries
             where accepted_at is null and dead_lettered_at is null) as milestone_email_pending,
           (select count(*)::int from app.milestone_email_deliveries
             where dead_lettered_at is not null) as milestone_email_failed,
           (select count(*)::int from app.milestone_email_deliveries
             where bounced_at is not null) as milestone_email_bounced,
           (select count(*)::int from app.milestone_email_deliveries
             where accepted_at is null and dead_lettered_at is null
               and created_at<now()-interval '5 minutes') as milestone_email_delayed,
           (select count(*)::int from app.integration_jobs where job_status in ('FAILED','UNAVAILABLE')) as integration_failed,
           (select count(*)::int from app.market_reference_watches where last_error_code is not null) as market_refresh_failed,
           (select count(*)::int from app.driver_push_deliveries where status in ('PENDING','SENDING','WAITING_RECEIPT')) as push_pending,
           (select count(*)::int from app.driver_push_deliveries where status='FAILED') as push_failed,
           (select count(*)::int from app.driver_push_deliveries
             where (status in ('PENDING','WAITING_RECEIPT') and next_attempt_at<now()-interval '5 minutes')
                or (status='SENDING' and locked_at<now()-interval '5 minutes')) as push_delayed,
           (select count(*)::int from app.driver_location_pings where expires_at<=now()) as expired_location_pings,
           (select count(*)::int from app.listing_images where status='REJECTED'
             and storage_cleaned_at is null and created_at<now()-interval '3 hours') as image_cleanup_pending,
           (select count(*)::int from app.listing_image_derivatives where retained_at is null
             and cleaned_at is null and created_at<now()-interval '15 minutes') as derivative_cleanup_pending,
           (select last_completed_at from app.worker_heartbeat where singleton) as last_worker_tick_at`,
      );
      const counts = result.rows[0];
      const workerExpected = Boolean(
        config.WORKER_PUBLIC_URL &&
        (config.CRON_SECRET ||
          (config.QSTASH_CURRENT_SIGNING_KEY &&
            config.QSTASH_NEXT_SIGNING_KEY)),
      );
      const workerAlert = workerHeartbeatAlert(
        counts.last_worker_tick_at,
        workerExpected,
      );
      const alerts = [
        ...(workerAlert ? [workerAlert] : []),
        ...(counts.outbox_dead_lettered > 0 ? ['OUTBOX_DEAD_LETTER'] : []),
        ...(counts.outbox_delayed > 0 ? ['OUTBOX_DELAYED'] : []),
        ...(counts.milestone_email_failed > 0
          ? ['MILESTONE_EMAIL_FAILURE']
          : []),
        ...(counts.milestone_email_bounced > 0
          ? ['MILESTONE_EMAIL_BOUNCED']
          : []),
        ...(counts.milestone_email_delayed > 0
          ? ['MILESTONE_EMAIL_DELAYED']
          : []),
        ...(counts.integration_failed > 0 ? ['INTEGRATION_FAILURE'] : []),
        ...(counts.market_refresh_failed > 0 ? ['MARKET_REFRESH_FAILURE'] : []),
        ...(counts.push_failed > 0 ? ['PUSH_FAILURE'] : []),
        ...(counts.push_delayed > 0 ? ['PUSH_DELAYED'] : []),
        ...(counts.expired_location_pings > 500
          ? ['LOCATION_RETENTION_BACKLOG']
          : []),
        ...(counts.image_cleanup_pending > 100
          ? ['IMAGE_CLEANUP_BACKLOG']
          : []),
        ...(counts.derivative_cleanup_pending > 100
          ? ['DERIVATIVE_CLEANUP_BACKLOG']
          : []),
      ];
      response.json({
        data: {
          status: alerts.length ? 'degraded' : 'ok',
          alerts,
          counts,
          databaseLatencyMs: Math.round(performance.now() - started),
        },
      });
    } catch (error) {
      next(error);
    }
  });
  // Driver activation challenge is public: the driver has no session yet at that point.
  app.post('/api/v1/driver/activation-challenge', activationChallenge);
  app.use(
    '/api/v1',
    requireActor,
    actionConfirmations,
    driverKyc,
    driverPush,
    driverSupport,
    feedbackRouter,
    platform,
    directBank,
    partyEway,
    listingMedia,
    realtime,
    reviews,
    weightPolicy,
    documentPacket,
    businessLocations,
    destinationChanges,
    fleetCorridors,
    packingProfiles,
    consignmentPacking,
    weightAdjustments,
    demoEway,
    location,
    exceptions,
    changeApprovals,
    documents,
    verificationFeedback,
    businesses,
    appContext,
    references,
    catalogue,
    rfqs,
    carts,
    orders,
    orderDisputes,
    consignments,
    sellerDispatch,
    invoices,
    offers,
    fleet,
    freight,
    checkout,
    dispatch,
    pooling,
    activePooling,
    poolStopExecution,
    splitDelivery,
    media,
    execution,
    incidents,
    commercial,
  );
  app.use(errorHandler);
  return app;
}

const entry = process.argv[1]?.replace(/\\/g, '/') ?? '';
const app = createApp();
export default app;
if (entry.endsWith('src/server.ts') || entry.endsWith('dist/server.js')) {
  ensureRuntimeReady()
    .then(() => {
      app.listen(config.PORT, () =>
        apiLogger.info(
          { port: config.PORT },
          `${config.APP_NAME} API listening`,
        ),
      );
    })
    .catch(() => {
      apiLogger.error(
        'Runtime database preflight failed; verify restricted role and installed migrations',
      );
      process.exitCode = 1;
      void Promise.all([pool.end(), adminPool.end(), authPool.end()]);
    });
}

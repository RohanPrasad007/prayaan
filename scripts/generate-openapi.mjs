import { fleetTripProgressReadSchema } from '../apps/api/src/fleet-trip-progress.ts';
import {
  capacityHoldInput,
  capacityHoldReleaseInput,
  capacityHoldResult,
} from '../apps/api/src/routes/capacity-hold-schema.ts';
import { splitPlanSchema } from '../apps/api/src/split-delivery.ts';
import {
  splitMeasurementSchema,
  splitReceiptVerificationSchema,
  splitReconciliationSchema,
  splitPlanViewSchema,
  splitPlanReadSchema,
  splitExecutionReadSchema,
  splitMeasurementResultSchema,
  splitReceiptCodeResultSchema,
  splitReceiptResultSchema,
  splitReconciliationResultSchema,
  splitProofsResultSchema,
} from '../apps/api/src/routes/split-delivery-schema.ts';
import {
  freightViewSchema,
  consignmentFreightViewSchema,
} from '../apps/api/src/order-freight-view.ts';
import { orderPaymentSummarySchema } from '../apps/api/src/order-payment-view.ts';
import {
  dispatchRecoverySchema,
  unfinishedScheduleSchema,
} from '../apps/api/src/routes/dispatch-recovery-schema.ts';
import { ROAD_GEOMETRY_MAX_POINTS } from '../packages/api-contract/src/road-geometry-policy.js';
import { verificationFeedbackResultSchema } from '../apps/api/src/routes/verification-feedback-schema.ts';
import { documentReviewStateSchema } from '../apps/api/src/routes/document-review-state-schema.ts';
import {
  platformTriageInputSchema,
  ewayQueueResultSchema,
  ratingQueueResultSchema,
  recordQueueResultSchema,
  operationsQueueResultSchema,
  recordWorkspaceResultSchema,
  ewayDetailResultSchema,
  ratingDetailResultSchema,
} from '../apps/api/src/routes/platform-schema.ts';
import {
  roadPreviewInput,
  roadCommitInput,
} from '../apps/api/src/routes/road-route-schema.ts';
import {
  freightAcceptInputSchema,
  checkoutFreightPreviewSchema,
  checkoutFreightPreviewResultSchema,
} from '../apps/api/src/routes/checkout-schema.ts';
import { createLotSchema } from '../apps/api/src/routes/catalogue-schema.ts';
import { updateLotPackingSchema } from '../apps/api/src/lot-packing.ts';
import { orderDemoPaymentSchema } from '../apps/api/src/upfront-order.ts';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { z } from 'zod';
import {
  beneficiaryInputSchema,
  bankInstructionInputSchema,
  bankReleaseInputSchema,
  beneficiaryAckSchema,
  receiptIntentSchema,
  payerClaimSchema,
  payeeConfirmSchema,
  paymentNoteSchema,
  paymentPartyNoteSchema,
} from '../apps/api/src/routes/direct-bank-schema.ts';
import {
  ewayDecisionInputSchema,
  ewayBillInputSchema,
  ewayReviewInputSchema,
  ewayCancelInputSchema,
} from '../apps/api/src/routes/party-eway-schema.ts';
import {
  entityVerificationInputSchema,
  verificationQueueResultSchema,
  verificationDetailResultSchema,
  verificationDecisionResultSchema,
} from '../apps/api/src/routes/platform-verifications-schema.ts';
import { manualDocumentReviewInputSchema } from '../apps/api/src/routes/platform-documents-schema.ts';
import { driverLocationBatchSchema } from '../apps/api/src/routes/location-schema.ts';
import {
  driverKycSubmissionSchema,
  driverKycUploadIntentSchema,
} from '../apps/api/src/routes/driver-kyc-schema.ts';
import { putCartItemSchema } from '../apps/api/src/routes/cart-schema.ts';
import {
  createFleetVehicleSchema,
  completeVehicleLengthSchema,
  updateFleetVehicleSchema,
  fleetVehicleAvailabilitySchema,
} from '../apps/api/src/routes/fleet-vehicle-schema.ts';
import { consignmentReadySchema } from '../apps/api/src/routes/consignment-ready-schema.ts';
import { packingLineSchema } from '../apps/api/src/packing-plan.ts';
import {
  createPackingProfileSchema,
  updatePackingProfileSchema,
} from '../apps/api/src/routes/packing-profile-schema.ts';
import { declareConsignmentPackingSchema } from '../apps/api/src/routes/consignment-packing-schema.ts';
import {
  reportOrderDisputeSchema,
  updateOrderDisputeSchema,
} from '../apps/api/src/routes/order-dispute-schema.ts';
import { realtimeTopicSchema } from '../apps/api/src/routes/realtime-token-schema.ts';
import { registerDriverPushDeviceSchema } from '../apps/api/src/routes/driver-push-schema.ts';
import { updateBusinessProfileSchema } from '../apps/api/src/routes/business-profile-schema.ts';
import { languagePreferenceInput } from '../apps/api/src/presentation-language.ts';
import {
  createBusinessSchema,
  selfDispatchSettingsSchema,
} from '../apps/api/src/routes/business-schema.ts';
import {
  createRfqSchema,
  submitRfqBidSchema,
} from '../apps/api/src/routes/rfq-schema.ts';
import { carrierQuoteSchema } from '../apps/api/src/routes/carrier-quote-schema.ts';
import {
  createFleetCorridorSchema,
  reviseFleetCorridorSchema,
} from '../apps/api/src/routes/fleet-corridor-schema.ts';
import {
  createTripSchema,
  attachTripConsignmentSchema,
  assignTripSchema,
  reassignTripSchema,
} from '../apps/api/src/routes/trip-scheduling-schema.ts';
import {
  createTransportRequestSchema,
  acceptTransportRequestSchema,
  rejectTransportRequestSchema,
} from '../apps/api/src/routes/transport-request-schema.ts';
import { markFleetNotificationReadSchema } from '../apps/api/src/routes/fleet-notification-schema.ts';
import { createDriverSupportRequest } from '../apps/api/src/routes/driver-support-schema.ts';
import {
  feedbackCreate,
  feedbackAction,
  feedbackDetail,
  feedbackPage,
  feedbackList,
} from '../apps/api/src/routes/feedback-schema.ts';
import {
  contactInputSchema,
  businessContactInputSchema,
  bookingContactInputSchema,
} from '../apps/api/src/shipment-contacts.ts';
import {
  createReviewSchema,
  editReviewSchema,
  moderateReviewSchema,
} from '../apps/api/src/routes/reviews-schema.ts';
import {
  approveWeightPolicySchema,
  proposeWeightPolicySchema,
} from '../apps/api/src/routes/weight-policy-schema.ts';
import {
  approveWeightAdjustmentSchema,
  disputeWeightAdjustmentSchema,
  proposeWeightAdjustmentSchema,
} from '../apps/api/src/routes/weight-adjustment-schema.ts';
import {
  createBusinessLocationSchema,
  reviseBusinessLocationSchema,
  confirmBusinessLocationSchema,
} from '../apps/api/src/routes/business-location-schema.ts';
import {
  proposeDestinationChangeSchema,
  proposeOriginChangeSchema,
  decideDestinationChangeSchema,
  remediateRouteSchema,
  destinationChangeRecordSchema,
  correctedTripWindowSchema,
} from '../apps/api/src/routes/destination-change-schema.ts';

const runtimeInputSchema = (schema) => {
  const input = z.toJSONSchema(schema, { io: 'input' });
  delete input.$schema;
  return input;
};
import {
  reportDriverIncidentSchema,
  incidentUpdateSchema,
} from '../apps/api/src/routes/incident-schema.ts';
import {
  driverMediaUploadIntentSchema,
  driverEvidenceSchema,
} from '../apps/api/src/routes/driver-media-schema.ts';
import {
  reportTripExceptionSchema,
  resolveTripExceptionSchema,
  rejectTripChangeSchema,
} from '../apps/api/src/routes/trip-exception-schema.ts';

const repositoryRoot = resolve(import.meta.dirname, '..');
const routeDir = join(repositoryRoot, 'apps/api/src/routes');
const reference = readFileSync(
  join(repositoryRoot, 'docs/api/endpoint-reference.md'),
  'utf8',
);
const output = join(repositoryRoot, 'docs/api/openapi.yaml');
const documented = new Map();
for (const line of reference.split(/\r?\n/)) {
  const match = line.match(
    /^\|\s*`(GET|POST|PUT|PATCH|DELETE)\s+(\/[^`?]+)(?:\?[^`]*)?`(\s*\*\*I\*\*)?/,
  );
  if (match)
    documented.set(`${match[1]} ${match[2].replace(/:[^/]+/g, ':param')}`, {
      line,
      idempotent: Boolean(match[3]),
    });
}

const routes = [];
// Feedback shares registration logic across the user and guarded Admin routers.
for (const prefix of ['/api/v1/feedback', '/api/v1/platform/feedback']) {
  for (const [method, suffix] of [
    ['GET', ''],
    ['GET', '/:id'],
    ['POST', '/:id/actions'],
  ])
    routes.push({
      method,
      path: `${prefix}${suffix}`,
      tag: 'feedback',
      line: '',
      registration: '',
      returns201: false,
    });
}
routes.push({
  method: 'POST',
  path: '/api/v1/feedback',
  tag: 'feedback',
  line: '',
  registration: '',
  returns201: true,
});
for (const file of [
  ...readdirSync(routeDir).filter((name) => name.endsWith('.ts')),
  '../action-confirmations.ts',
]) {
  const full = join(routeDir, file);
  const source = readFileSync(full, 'utf8');
  const tag = basename(file, '.ts');
  const matches = [
    ...source.matchAll(
      /router\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']/g,
    ),
  ];
  for (const [index, match] of matches.entries()) {
    const body = source.slice(
      match.index,
      matches[index + 1]?.index ?? source.length,
    );
    const firstLine = source.slice(
      match.index,
      source.indexOf('\n', match.index),
    );
    const registration =
      body.match(/^[\s\S]*?(?=\basyncRoute\s*\()/)?.[0] ?? firstLine;
    routes.push({
      method: match[1].toUpperCase(),
      path: `/api/v1${match[2]}`,
      tag,
      line: firstLine,
      registration,
      returns201: /response\s*\.\s*status\([^)]*\b201\b/.test(body),
    });
  }
}
routes.push({
  method: 'POST',
  path: '/api/v1/driver/activation-challenge',
  tag: 'fleet',
  line: '',
});
routes.push({ method: 'GET', path: '/health', tag: 'system', line: '' });
routes.push({ method: 'GET', path: '/ready', tag: 'system', line: '' });
routes.push({ method: 'GET', path: '/openapi.json', tag: 'system', line: '' });
routes.push({ method: 'GET', path: '/reference', tag: 'system', line: '' });
routes.push({
  method: 'GET',
  path: '/internal/status',
  tag: 'system',
  line: '',
});
routes.push({
  method: 'GET',
  path: '/internal/worker/tick',
  tag: 'system',
  line: '',
});
routes.push({
  method: 'POST',
  path: '/internal/qstash/worker/tick',
  tag: 'system',
  line: '',
});
for (const [method, path] of [
  ['GET', '/api/auth/turnstile-challenge'],
  ['POST', '/api/auth/email-otp/send-verification-otp'],
  ['POST', '/api/auth/sign-in/email-otp'],
  ['GET', '/api/auth/get-session'],
  ['POST', '/api/auth/sign-out'],
])
  routes.push({ method, path, tag: 'authentication', line: '' });

const paths = {};
const uuid = { type: 'string', format: 'uuid' };
const moneyInput = {
  type: 'integer',
  minimum: 0,
  maximum: Number.MAX_SAFE_INTEGER,
  description:
    'Integer paise in a JSON number; responses serialize int8 values as decimal strings',
};
const quantity = { type: 'number', exclusiveMinimum: 0, multipleOf: 0.0001 };
const dateTime = { type: 'string', format: 'date-time' };
const email = { type: 'string', format: 'email' };
const phone = { type: 'string', pattern: '^\\+[1-9][0-9]{7,14}$' };
const mimeType = { type: 'string', enum: ['image/jpeg', 'image/png'] };
const mediaSize = { type: 'integer', minimum: 1, maximum: 6_000_000 };
const object = (required, properties) => ({
  type: 'object',
  additionalProperties: false,
  required,
  properties,
});
const realtimeTopicParameterSchema = z.toJSONSchema(realtimeTopicSchema, {
  io: 'input',
});
delete realtimeTopicParameterSchema.$schema;
const bookingLocation = object(['city'], {
  city: { type: 'string', minLength: 2, maxLength: 100 },
  locationName: { type: 'string', minLength: 2, maxLength: 180 },
  address: { type: 'string', minLength: 5, maxLength: 500 },
  state: { type: 'string', minLength: 2, maxLength: 100 },
  pincode: { type: 'string', pattern: '^[0-9]{6}$' },
  latitude: { type: 'number', minimum: -90, maximum: 90 },
  longitude: { type: 'number', minimum: -180, maximum: 180 },
});
const selectableBookingLocation = {
  anyOf: [
    bookingLocation,
    object(['locationId', 'version'], {
      locationId: uuid,
      version: { type: 'integer', minimum: 1 },
    }),
  ],
};
const offerItem = {
  type: 'object',
  additionalProperties: false,
  required: ['lotId', 'quantity', 'unitPriceMinor'],
  properties: {
    lotId: uuid,
    quantity: { ...quantity, maximum: 1_000_000_000 },
    unitPriceMinor: moneyInput,
  },
};
import {
  activePoolPreviewSchema,
  activePoolClaimSchema,
  poolTruckPreferenceSchema,
  poolOpportunityVisibilitySchema,
  completePoolStopSchema,
} from '../apps/api/src/routes/active-pooling-schema.ts';
const requestSchemas = {
  'POST /api/v1/feedback': runtimeInputSchema(feedbackCreate),
  'POST /api/v1/feedback/:param/actions': runtimeInputSchema(feedbackAction),
  'POST /api/v1/platform/feedback/:param/actions':
    runtimeInputSchema(feedbackAction),
  'POST /api/v1/trips/:param/split-drops/:param/receipt-code':
    runtimeInputSchema(z.strictObject({})),
  'PUT /api/v1/consignments/:param/split-plan':
    runtimeInputSchema(splitPlanSchema),
  'DELETE /api/v1/consignments/:param/split-plan': runtimeInputSchema(
    splitPlanSchema.omit({ drops: true }),
  ),
  'POST /api/v1/driver/trips/:param/split-drops/:param/measurement':
    runtimeInputSchema(splitMeasurementSchema),
  'POST /api/v1/driver/trips/:param/split-drops/:param/verify-receipt':
    runtimeInputSchema(splitReceiptVerificationSchema),
  'POST /api/v1/trips/:param/consignments/:param/split-reconciliation':
    runtimeInputSchema(splitReconciliationSchema),

  'POST /api/v1/trips/:param/route/correction-window': runtimeInputSchema(
    correctedTripWindowSchema,
  ),
  'POST /api/v1/consignments/:param/destination-changes': runtimeInputSchema(
    proposeDestinationChangeSchema,
  ),
  'POST /api/v1/consignments/:param/origin-changes': runtimeInputSchema(
    proposeOriginChangeSchema,
  ),
  'POST /api/v1/destination-changes/:param/decisions': runtimeInputSchema(
    decideDestinationChangeSchema,
  ),
  'POST /api/v1/trips/:param/route/remediate':
    runtimeInputSchema(remediateRouteSchema),
  'POST /api/v1/fleet/pooling/preview': runtimeInputSchema(
    activePoolPreviewSchema,
  ),
  'POST /api/v1/fleet/pooling/claim': runtimeInputSchema(activePoolClaimSchema),
  'PUT /api/v1/fleet/vehicles/:param/pooling': runtimeInputSchema(
    poolTruckPreferenceSchema,
  ),
  'PUT /api/v1/fleet/pooling/:param/visibility': runtimeInputSchema(
    poolOpportunityVisibilitySchema,
  ),
  'POST /api/v1/driver/trips/:param/pool-stops/:param/complete':
    runtimeInputSchema(completePoolStopSchema),
  'PUT /api/v1/businesses/:param/bank-beneficiary': runtimeInputSchema(
    beneficiaryInputSchema,
  ),
  'POST /api/v1/consignments/:param/bank-instructions': runtimeInputSchema(
    bankInstructionInputSchema,
  ),
  'POST /api/v1/orders/:param/bank-release': runtimeInputSchema(
    bankReleaseInputSchema,
  ),
  'POST /api/v1/bank-instructions/:param/acknowledge-beneficiary':
    runtimeInputSchema(beneficiaryAckSchema),
  'POST /api/v1/bank-instructions/:param/receipt-upload-intents':
    runtimeInputSchema(receiptIntentSchema),
  'POST /api/v1/bank-instructions/:param/claim':
    runtimeInputSchema(payerClaimSchema),
  'POST /api/v1/bank-instructions/:param/confirm-credit':
    runtimeInputSchema(payeeConfirmSchema),
  'POST /api/v1/bank-instructions/:param/dispute': runtimeInputSchema(
    paymentPartyNoteSchema,
  ),
  'POST /api/v1/bank-instructions/:param/withdraw-dispute': runtimeInputSchema(
    paymentPartyNoteSchema,
  ),
  'POST /api/v1/bank-instructions/:param/record-reversal':
    runtimeInputSchema(paymentNoteSchema),
  'PUT /api/v1/consignments/:param/eway/decision': runtimeInputSchema(
    ewayDecisionInputSchema,
  ),
  'POST /api/v1/consignments/:param/eway/upload-intents':
    runtimeInputSchema(ewayBillInputSchema),
  'POST /api/v1/consignments/:param/eway/:param/complete': object([], {}),
  'POST /api/v1/consignments/:param/eway/:param/review': runtimeInputSchema(
    ewayReviewInputSchema,
  ),
  'POST /api/v1/consignments/:param/eway/:param/cancel': runtimeInputSchema(
    ewayCancelInputSchema,
  ),
  'POST /api/v1/businesses/:param/locations': runtimeInputSchema(
    createBusinessLocationSchema,
  ),
  'PATCH /api/v1/businesses/:param/locations/:param': runtimeInputSchema(
    reviseBusinessLocationSchema,
  ),
  'POST /api/v1/businesses/:param/locations/:param/confirm': runtimeInputSchema(
    confirmBusinessLocationSchema,
  ),
  'POST /api/v1/trips/:param/consignments/:param/epod': object([], {}),
  'POST /api/v1/consignments/:param/weight-policies': runtimeInputSchema(
    proposeWeightPolicySchema,
  ),
  'POST /api/v1/consignments/:param/weight-policies/:param/approve':
    runtimeInputSchema(approveWeightPolicySchema),
  'POST /api/v1/consignments/:param/weight-adjustments': runtimeInputSchema(
    proposeWeightAdjustmentSchema,
  ),
  'POST /api/v1/consignments/:param/weight-adjustments/:param/approve':
    runtimeInputSchema(approveWeightAdjustmentSchema),
  'POST /api/v1/consignments/:param/weight-adjustments/:param/dispute':
    runtimeInputSchema(disputeWeightAdjustmentSchema),
  'POST /api/v1/reviews': runtimeInputSchema(createReviewSchema),
  'PATCH /api/v1/reviews/:param': runtimeInputSchema(editReviewSchema),
  'PATCH /api/v1/reviews/:param/moderation':
    runtimeInputSchema(moderateReviewSchema),
  'PUT /api/v1/businesses/:param/operation-contacts/:param': runtimeInputSchema(
    businessContactInputSchema,
  ),
  'PUT /api/v1/consignments/:param/contacts/:param': runtimeInputSchema(
    bookingContactInputSchema,
  ),
  'POST /api/v1/driver/trips/:param/arrival': object(
    ['clientEventId', 'capturedAt'],
    {
      clientEventId: uuid,
      capturedAt: dateTime,
      consignmentId: uuid,
      position: object(['latitude', 'longitude', 'accuracyM'], {
        latitude: { type: 'number', minimum: -90, maximum: 90 },
        longitude: { type: 'number', minimum: -180, maximum: 180 },
        accuracyM: { type: 'number', minimum: 0, maximum: 10000 },
      }),
    },
  ),
  'POST /api/v1/platform/cases/:param/:param/triage': runtimeInputSchema(
    platformTriageInputSchema,
  ),
  'POST /api/v1/platform/eway/:param/:param/review': runtimeInputSchema(
    ewayReviewInputSchema,
  ),
  'POST /api/v1/platform/ratings/:param/moderation':
    runtimeInputSchema(moderateReviewSchema),
  'POST /api/v1/platform/staff': object(
    ['userId', 'role', 'active', 'reason'],
    {
      userId: { type: 'string', minLength: 1, maxLength: 128 },
      role: { type: 'string', enum: ['SUPER_ADMIN', 'ADMIN'] },
      active: { type: 'boolean' },
      reason: { type: 'string', minLength: 5, maxLength: 500 },
    },
  ),
  'POST /api/v1/platform/verifications/:param/:param': runtimeInputSchema(
    entityVerificationInputSchema,
  ),
  'POST /api/v1/platform/document-reviews/:param/:param': runtimeInputSchema(
    manualDocumentReviewInputSchema,
  ),
  'POST /api/v1/driver/support-requests': runtimeInputSchema(
    createDriverSupportRequest,
  ),
  'PATCH /api/v1/fleet-businesses/:param/notifications/:param/read':
    runtimeInputSchema(markFleetNotificationReadSchema),
  'POST /api/auth/email-otp/send-verification-otp': object(['email', 'type'], {
    email,
    type: { type: 'string', const: 'sign-in' },
    turnstileToken: { type: 'string' },
  }),
  'POST /api/auth/sign-in/email-otp': object(['email', 'otp'], {
    email,
    otp: { type: 'string', pattern: '^[0-9]{6}$' },
  }),
  'POST /api/auth/sign-out': object([], {}),
  'POST /api/v1/freight-estimates/road-route': object(
    ['consignmentId', 'rateCardId'],
    {
      consignmentId: uuid,
      rateCardId: uuid,
      tollsMinor: moneyInput,
    },
  ),
  'POST /api/v1/packing/plan-preview': runtimeInputSchema(
    z.object({
      sellerBusinessId: z.uuid(),
      lines: z.array(packingLineSchema).min(1).max(100),
    }),
  ),
  'PATCH /api/v1/lots/:param': runtimeInputSchema(updateLotPackingSchema),
  'POST /api/v1/checkout/freight-preview': runtimeInputSchema(
    checkoutFreightPreviewSchema,
  ),
  'POST /api/v1/packing/profiles': runtimeInputSchema(
    createPackingProfileSchema,
  ),
  'PUT /api/v1/packing/profiles/:param': runtimeInputSchema(
    updatePackingProfileSchema,
  ),
  'PUT /api/v1/consignments/:param/packing-plan': runtimeInputSchema(
    declareConsignmentPackingSchema,
  ),
  'PUT /api/v1/driver/push-devices/:param': (() => {
    const schema = z.toJSONSchema(registerDriverPushDeviceSchema, {
      io: 'input',
    });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/lots/:param/images/upload-intents': object(
    ['mimeType', 'sizeBytes'],
    {
      mimeType,
      sizeBytes: mediaSize,
    },
  ),
  'POST /api/v1/lots/:param/images/:param/complete': object([], {}),
  'PUT /api/v1/lots/:param/origin-location': selectableBookingLocation,
  'PUT /api/v1/lots/:param/pack-size': object(['unitsPerPack'], {
    expectedVersion: {
      type: 'integer',
      minimum: 1,
      description:
        'New clients pin the originally edited listing version; a stale update returns LOT_VERSION_CHANGED.',
    },
    unitsPerPack: {
      type: ['number', 'null'],
      exclusiveMinimum: 0,
      multipleOf: 0.0001,
    },
  }),
  'POST /api/v1/lots/:param/supply-mode': object(['supplyMode'], {
    supplyMode: { type: 'string', enum: ['STOCKED', 'ON_DEMAND'] },
    leadTimeDays: { type: 'integer', minimum: 1, maximum: 365 },
  }),
  'POST /api/v1/businesses/:param/self-dispatch-settings': (() => {
    const schema = z.toJSONSchema(selfDispatchSettingsSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/consignments/:param/self-dispatch': object(
    ['vehicleRegistration', 'driverName', 'driverPhoneE164'],
    {
      vehicleRegistration: { type: 'string', minLength: 5, maxLength: 20 },
      driverName: { type: 'string', minLength: 2, maxLength: 160 },
      driverPhoneE164: phone,
    },
  ),
  'POST /api/v1/consignments/:param/self-dispatch/submit-delivery': object(
    ['proofReference', 'receiverName'],
    {
      proofReference: { type: 'string', minLength: 6, maxLength: 200 },
      receiverName: { type: 'string', minLength: 2, maxLength: 160 },
    },
  ),
  'POST /api/v1/consignments/:param/self-dispatch/confirm-delivery': object(
    [],
    {
      confirmationId: uuid,
    },
  ),
  'POST /api/v1/orders/:param/invoice-drafts': object(
    [
      'sellerBusinessId',
      'kind',
      'originStateCode',
      'placeOfSupplyStateCode',
      'lines',
    ],
    {
      sellerBusinessId: uuid,
      kind: { type: 'string', enum: ['PROFORMA', 'COMMERCIAL'] },
      originStateCode: { type: 'string', pattern: '^[0-9]{2}$' },
      placeOfSupplyStateCode: { type: 'string', pattern: '^[0-9]{2}$' },
      sellerGstin: { type: 'string', pattern: '^[0-9A-Z]{15}$' },
      buyerGstin: { type: 'string', pattern: '^[0-9A-Z]{15}$' },
      lines: {
        type: 'array',
        minItems: 1,
        maxItems: 100,
        items: object(['orderItemId', 'hsnCode', 'gstRateBp'], {
          orderItemId: uuid,
          hsnCode: { type: 'string', pattern: '^[0-9]{4,8}$' },
          gstRateBp: { type: 'integer', minimum: 0, maximum: 10000 },
        }),
      },
    },
  ),
  'POST /api/v1/action-confirmations': object(['action', 'resourceId'], {
    action: { type: 'string', enum: ['ACCEPT_OFFER', 'CONFIRM_DELIVERY'] },
    resourceId: uuid,
  }),
  'POST /api/v1/action-confirmations/:param/verify': object(['code'], {
    code: { type: 'string', pattern: '^[0-9]{6}$' },
  }),
  'POST /api/v1/businesses': (() => {
    const schema = z.toJSONSchema(createBusinessSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'PUT /api/v1/cart/items/:param': (() => {
    const schema = z.toJSONSchema(putCartItemSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/cart/reorder/:param': object(['buyerBusinessId'], {
    buyerBusinessId: uuid,
  }),
  'POST /api/v1/consignments/:param/cancel': object([], {
    reason: { type: 'string', minLength: 3, maxLength: 500 },
  }),
  'POST /api/v1/consignments/:param/eway-bill/demo': object(
    ['originPincode', 'destinationPincode'],
    {
      tripId: uuid,
      originPincode: { type: 'string', pattern: '^[0-9]{6}$' },
      destinationPincode: { type: 'string', pattern: '^[0-9]{6}$' },
      hsnCode: { type: 'string', pattern: '^[0-9]{4,8}$' },
      vehicleNumber: { type: 'string', minLength: 5, maxLength: 20 },
    },
  ),
  'POST /api/v1/driver/activate': object(['code'], {
    code: { type: 'string', pattern: '^[A-F0-9]{32}$' },
  }),
  'POST /api/v1/driver/kyc-upload-intents': (() => {
    const schema = z.toJSONSchema(driverKycUploadIntentSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/driver/submit-kyc': (() => {
    const schema = z.toJSONSchema(driverKycSubmissionSchema, { io: 'input' });
    delete schema.$schema;
    schema.properties.documentAssetIds.uniqueItems = true;
    return schema;
  })(),
  'POST /api/v1/driver/trips/:param/media-upload-intents': (() => {
    const schema = z.toJSONSchema(driverMediaUploadIntentSchema, {
      io: 'input',
    });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/driver/trips/:param/evidence': (() => {
    const schema = z.toJSONSchema(driverEvidenceSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/drivers': object(
    ['ownerBusinessId', 'fullName', 'phoneNumber'],
    {
      ownerBusinessId: uuid,
      fullName: { type: 'string', minLength: 2, maxLength: 160 },
      phoneNumber: phone,
      email,
    },
  ),
  'PATCH /api/v1/drivers/:param': {
    ...object([], {
      fullName: { type: 'string', minLength: 2, maxLength: 160 },
      phoneNumber: phone,
    }),
    minProperties: 1,
  },
  'POST /api/v1/driver/activation-challenge': {
    ...object(['code'], {
      phoneNumber: { type: 'string' },
      email: { type: 'string', format: 'email' },
      code: { type: 'string', pattern: '^[A-F0-9]{32}$' },
    }),
    oneOf: [{ required: ['phoneNumber'] }, { required: ['email'] }],
  },
  'PATCH /api/v1/drivers/:param/email': object(['email'], {
    email: { type: 'string', format: 'email' },
  }),
  'PATCH /api/v1/drivers/:param/standing-vehicle': object(['vehicleId'], {
    vehicleId: { type: ['string', 'null'], format: 'uuid' },
  }),
  'POST /api/v1/vehicles/:param/document-upload-intents': object(
    ['documentType', 'fileName', 'mimeType', 'sizeBytes'],
    {
      documentType: {
        type: 'string',
        enum: [
          'REGISTRATION_CERTIFICATE',
          'FITNESS_CERTIFICATE',
          'INSURANCE_POLICY',
          'POLLUTION_UNDER_CONTROL',
          'NATIONAL_PERMIT',
        ],
      },
      fileName: { type: 'string', minLength: 1, maxLength: 180 },
      mimeType: {
        type: 'string',
        enum: ['application/pdf', 'image/jpeg', 'image/png'],
      },
      sizeBytes: { type: 'integer', minimum: 1, maximum: 10_485_760 },
      documentNumber: { type: 'string', minLength: 2, maxLength: 80 },
      validUntil: { type: 'string', format: 'date' },
    },
  ),
  'PATCH /api/v1/documents/:param/verification': object(['status'], {
    status: { type: 'string', enum: ['VERIFIED', 'DEMO_VERIFIED', 'REJECTED'] },
    rejectionReason: { type: ['string', 'null'], minLength: 3, maxLength: 500 },
  }),
  'POST /api/v1/transport-requests/:param/reject': runtimeInputSchema(
    rejectTransportRequestSchema,
  ),
  'POST /api/v1/transport-requests/:param/accept': runtimeInputSchema(
    acceptTransportRequestSchema,
  ),
  'POST /api/v1/incidents/:param/updates': (() => {
    const schema = z.toJSONSchema(incidentUpdateSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/order-disputes': (() => {
    const schema = z.toJSONSchema(reportOrderDisputeSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/order-disputes/:param/updates': (() => {
    const schema = z.toJSONSchema(updateOrderDisputeSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/offers/:param/convert-to-order': object(['destination'], {
    destination: selectableBookingLocation,
    deliveryContact: runtimeInputSchema(contactInputSchema),
  }),
  'POST /api/v1/offers/:param/messages': object(['message'], {
    message: { type: 'string', minLength: 1, maxLength: 4000 },
    businessId: uuid,
  }),
  'POST /api/v1/rfqs/:param/award': object(['bidId'], { bidId: uuid }),
  'POST /api/v1/rfqs': z.toJSONSchema(createRfqSchema, { io: 'input' }),
  'POST /api/v1/rfqs/:param/bids': z.toJSONSchema(submitRfqBidSchema, {
    io: 'input',
  }),
  'POST /api/v1/rfqs/:param/convert-to-order': object(['destination'], {
    destination: selectableBookingLocation,
    deliveryContact: runtimeInputSchema(contactInputSchema),
  }),
  'POST /api/v1/subscriptions/demo': object(['businessId', 'method'], {
    businessId: uuid,
    method: {
      type: 'string',
      enum: ['UPI_SIMULATED', 'NEFT_SIMULATED', 'RTGS_SIMULATED'],
    },
  }),
  'POST /api/v1/orders/:param/payments/demo': runtimeInputSchema(
    orderDemoPaymentSchema,
  ),
  'POST /api/v1/transport-requests': runtimeInputSchema(
    createTransportRequestSchema,
  ),
  'POST /api/v1/fleet/corridors': runtimeInputSchema(createFleetCorridorSchema),
  'PATCH /api/v1/fleet/corridors/:param': runtimeInputSchema(
    reviseFleetCorridorSchema,
  ),
  'POST /api/v1/trips': runtimeInputSchema(createTripSchema),
  'POST /api/v1/trips/:param/unfinished-schedule': runtimeInputSchema(
    unfinishedScheduleSchema,
  ),
  'POST /api/v1/trips/:param/consignments': runtimeInputSchema(
    attachTripConsignmentSchema,
  ),
  'POST /api/v1/trips/:param/assign': runtimeInputSchema(assignTripSchema),
  'POST /api/v1/trips/:param/reassign': runtimeInputSchema(reassignTripSchema),
  'POST /api/v1/trips/:param/eway-bill/update-vehicle': object(
    ['demoReference', 'vehicleNumber', 'reasonCode', 'reasonRemark'],
    {
      demoReference: { type: 'string', pattern: '^DEMO-EWB-[A-Z0-9]+$' },
      vehicleNumber: { type: 'string', minLength: 5, maxLength: 20 },
      reasonCode: { type: 'string', enum: ['BREAKDOWN', 'TRANSSHIPMENT'] },
      reasonRemark: { type: 'string', minLength: 5, maxLength: 500 },
    },
  ),
  'POST /api/v1/trips/:param/route/road-preview':
    runtimeInputSchema(roadPreviewInput),
  'POST /api/v1/trips/:param/route/road': runtimeInputSchema(roadCommitInput),
  'POST /api/v1/trips/:param/route/demo': object(
    ['vehicleId', 'rateCardId', 'stops', 'legs'],
    {
      vehicleId: uuid,
      rateCardId: uuid,
      stops: {
        type: 'array',
        minItems: 2,
        maxItems: 50,
        items: object(['kind', 'address'], {
          kind: { type: 'string', enum: ['PICKUP', 'DROP', 'WAYPOINT'] },
          address: { type: 'object', additionalProperties: true },
        }),
      },
      legs: {
        type: 'array',
        minItems: 1,
        maxItems: 49,
        items: object(['distanceM', 'consignmentIds'], {
          distanceM: {
            type: 'integer',
            minimum: 1,
            maximum: Number.MAX_SAFE_INTEGER,
          },
          tollsMinor: { ...moneyInput, default: 0 },
          consignmentIds: {
            type: 'array',
            minItems: 1,
            maxItems: 100,
            items: uuid,
          },
        }),
      },
      provisionalCargo: {
        type: 'array',
        maxItems: 100,
        items: object(
          [
            'consignmentId',
            'weightKg',
            'volumeM3',
            'packageEquivalent',
            'packageCount',
          ],
          {
            consignmentId: uuid,
            weightKg: { type: 'number', exclusiveMinimum: 0 },
            volumeM3: { type: 'number', exclusiveMinimum: 0 },
            packageEquivalent: { type: 'number', exclusiveMinimum: 0 },
            packageCount: { type: 'integer', minimum: 1 },
          },
        ),
      },
    },
  ),
  'PATCH /api/v1/me/language': z.toJSONSchema(languagePreferenceInput, {
    io: 'input',
  }),
  'PATCH /api/v1/me/profile': z.toJSONSchema(updateBusinessProfileSchema, {
    io: 'input',
  }),
  'POST /api/v1/lots': runtimeInputSchema(createLotSchema),
  'POST /api/v1/lots/:param/price': object(['askingPriceMinor'], {
    askingPriceMinor: moneyInput,
  }),
  'POST /api/v1/lots/:param/quantity': object(['availableQty'], {
    availableQty: { type: 'number', minimum: 0, multipleOf: 0.0001 },
  }),
  'POST /api/v1/orders': object(['buyerBusinessId', 'items', 'destination'], {
    buyerBusinessId: uuid,
    items: {
      type: 'array',
      minItems: 1,
      maxItems: 100,
      items: object(['lotId', 'quantity'], {
        lotId: uuid,
        quantity,
      }),
    },
    destination: selectableBookingLocation,
    deliveryContact: runtimeInputSchema(contactInputSchema),
  }),
  'POST /api/v1/orders/:param/cancel': object([], {
    reason: { type: 'string', minLength: 3, maxLength: 500 },
  }),
  'POST /api/v1/rate-cards/demo': object(
    ['ownerBusinessId', 'rateMinorPerKm'],
    {
      ownerBusinessId: uuid,
      rateMinorPerKm: { ...moneyInput, minimum: 1 },
      bodyMultiplierBp: {
        type: 'integer',
        minimum: 1000,
        maximum: 100000,
        default: 10000,
      },
    },
  ),
  'POST /api/v1/freight-estimates/demo': object(
    ['consignmentId', 'rateCardId', 'distanceM'],
    {
      consignmentId: uuid,
      rateCardId: uuid,
      distanceM: {
        type: 'integer',
        minimum: 1,
        maximum: Number.MAX_SAFE_INTEGER,
      },
      tollsMinor: { ...moneyInput, default: 0 },
    },
  ),
  'POST /api/v1/orders/:param/platform-freight': object([], {}),
  'POST /api/v1/orders/:param/accept-freight': runtimeInputSchema(
    freightAcceptInputSchema,
  ),
  'POST /api/v1/orders/:param/freight-quote-invitations': object(
    ['fleetBusinessId'],
    { fleetBusinessId: uuid },
  ),
  'POST /api/v1/freight-quote-invitations/:param/quotes': (() => {
    const schema = z.toJSONSchema(carrierQuoteSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'PUT /api/v1/driver/duty-status': object(['dutyStatus'], {
    dutyStatus: { type: 'string', enum: ['on_duty', 'off_duty', 'break'] },
  }),
  'POST /api/v1/driver/trips/:param/deliver': object(['evidenceId'], {
    evidenceId: uuid,
  }),
  'POST /api/v1/driver/trips/:param/incidents': (() => {
    const schema = z.toJSONSchema(reportDriverIncidentSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/driver/sos': object([], {
    tripId: uuid,
    location: object(['latitude', 'longitude', 'capturedAt'], {
      latitude: { type: 'number', minimum: -90, maximum: 90 },
      longitude: { type: 'number', minimum: -180, maximum: 180 },
      accuracyMeters: { type: 'number', minimum: 0 },
      capturedAt: dateTime,
    }),
  }),
  'POST /api/v1/driver/trips/:param/verify-delivery-otp': object(
    ['otp', 'evidenceId'],
    {
      otp: { type: 'string', pattern: '^[0-9]{6}$' },
      evidenceId: uuid,
    },
  ),
  'POST /api/v1/driver/trips/:param/consignments/:param/verify-delivery-otp':
    object(['otp', 'evidenceId'], {
      otp: { type: 'string', pattern: '^[0-9]{6}$' },
      evidenceId: uuid,
    }),
  'POST /api/v1/driver/trips/:param/consignments/:param/verify-pickup-otp':
    object(['otp'], {
      otp: { type: 'string', pattern: '^[0-9]{6}$' },
    }),
  'POST /api/v1/trips/:param/confirm-delivery': object([], {
    confirmationId: uuid,
  }),
  'POST /api/v1/trips/:param/consignments/:param/confirm-delivery': object([], {
    confirmationId: uuid,
  }),
  'POST /api/v1/driver/trips/:param/load-events/:param/recheck': {
    type: 'object',
    additionalProperties: false,
    properties: {},
  },
  'POST /api/v1/trips/:param/load-events/:param/resolve': object(['note'], {
    note: { type: 'string', minLength: 5, maxLength: 1000 },
  }),
  'POST /api/v1/offers': {
    type: 'object',
    additionalProperties: false,
    required: ['lotId', 'buyerBusinessId', 'validUntil', 'items'],
    properties: {
      lotId: uuid,
      buyerBusinessId: uuid,
      validUntil: { type: 'string', format: 'date-time' },
      items: { type: 'array', minItems: 1, maxItems: 20, items: offerItem },
      message: { type: 'string', minLength: 1, maxLength: 1000 },
    },
  },
  'POST /api/v1/offers/:param/respond': {
    type: 'object',
    additionalProperties: false,
    required: ['responseType'],
    properties: {
      businessId: uuid,
      expectedVersion: { type: 'integer', minimum: 1 },
      responseType: {
        type: 'string',
        enum: ['ACCEPT', 'COUNTEROFFER', 'REJECT'],
      },
      message: { type: 'string', maxLength: 1000 },
      items: { type: 'array', minItems: 1, maxItems: 20, items: offerItem },
    },
  },
  'POST /api/v1/offers/:param/withdraw': {
    type: 'object',
    additionalProperties: false,
    properties: { expectedVersion: { type: 'integer', minimum: 1 } },
  },
  'POST /api/v1/freight-estimates/:param/revise/demo': {
    type: 'object',
    additionalProperties: false,
    required: ['distanceM', 'reason'],
    properties: {
      distanceM: {
        type: 'integer',
        minimum: 1,
        maximum: Number.MAX_SAFE_INTEGER,
      },
      tollsMinor: { ...moneyInput, default: 0 },
      reason: { type: 'string', minLength: 5, maxLength: 500 },
    },
  },
  'POST /api/v1/driver/trips/:param/location/batch': (() => {
    const schema = z.toJSONSchema(driverLocationBatchSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/driver/trips/:param/exceptions': (() => {
    const schema = z.toJSONSchema(reportTripExceptionSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/trips/:param/exceptions/:param/resolve': (() => {
    const schema = z.toJSONSchema(resolveTripExceptionSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/trips/:param/change-approvals/:param/reject': (() => {
    const schema = z.toJSONSchema(rejectTripChangeSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/driver/trips/:param/load-events': {
    type: 'object',
    additionalProperties: false,
    required: [
      'consignmentId',
      'kind',
      'actualWeightKg',
      'actualPackageCount',
      'evidenceId',
    ],
    properties: {
      consignmentId: uuid,
      kind: { type: 'string', enum: ['LOAD', 'UNLOAD'] },
      actualWeightKg: { type: 'number', minimum: 0 },
      grossWeightKg: { type: 'number', minimum: 0, multipleOf: 0.001 },
      tareWeightKg: { type: 'number', minimum: 0, multipleOf: 0.001 },
      scalePrecisionG: { type: 'integer', minimum: 1, maximum: 10000 },
      actualPackageCount: { type: 'integer', minimum: 0 },
      evidenceId: uuid,
      varianceNote: { type: 'string', minLength: 3, maxLength: 1000 },
      correction: object(['eventId', 'expectedRevision', 'reason'], {
        eventId: uuid,
        expectedRevision: { type: 'integer', minimum: 0 },
        reason: { type: 'string', minLength: 5, maxLength: 1000 },
      }),
      items: {
        type: 'array',
        minItems: 1,
        maxItems: 100,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['orderItemId', 'actualQuantity'],
          properties: {
            orderItemId: uuid,
            actualQuantity: { type: 'number', minimum: 0, multipleOf: 0.0001 },
          },
        },
      },
    },
  },
  'POST /api/v1/consignments/:param/ready': (() => {
    const schema = z.toJSONSchema(consignmentReadySchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/vehicles/:param/complete-cargo-length': (() => {
    const schema = z.toJSONSchema(completeVehicleLengthSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'POST /api/v1/vehicles': (() => {
    const schema = z.toJSONSchema(createFleetVehicleSchema, { io: 'input' });
    delete schema.$schema;
    return schema;
  })(),
  'PATCH /api/v1/vehicles/:param': (() => {
    const schema = z.toJSONSchema(updateFleetVehicleSchema, { io: 'input' });
    delete schema.$schema;
    return { ...schema, minProperties: 1 };
  })(),
  'PATCH /api/v1/vehicles/:param/availability': (() => {
    const schema = z.toJSONSchema(fleetVehicleAvailabilitySchema, {
      io: 'input',
    });
    delete schema.$schema;
    return schema;
  })(),
};
const optionalBodies = new Set([
  'POST /api/auth/sign-out',
  'POST /api/v1/transport-requests/:param/accept',
  'POST /api/v1/consignments/:param/self-dispatch/confirm-delivery',
  'POST /api/v1/consignments/:param/cancel',
  'POST /api/v1/offers/:param/convert-to-order',
  'POST /api/v1/rfqs/:param/convert-to-order',
  'POST /api/v1/orders/:param/cancel',
  'POST /api/v1/trips/:param/confirm-delivery',
  'POST /api/v1/trips/:param/consignments/:param/confirm-delivery',
]);
const nullableString = { type: ['string', 'null'] };
const vehicleSummary = object(
  ['id', 'registrationNumber', 'status', 'verificationStatus'],
  {
    id: uuid,
    registrationNumber: { type: 'string' },
    status: { type: 'string' },
    verificationStatus: { type: 'string' },
  },
);
const nullableVehicle = { ...vehicleSummary, type: ['object', 'null'] };
const locationResult = object(['tripId', 'latest', 'stale', 'retentionDays'], {
  tripId: uuid,
  stale: { type: 'boolean' },
  retentionDays: { type: 'integer', const: 7 },
  latest: {
    type: ['object', 'null'],
    additionalProperties: false,
    required: [
      'id',
      'trip_id',
      'driver_id',
      'latitude',
      'longitude',
      'accuracy_m',
      'captured_at',
      'received_at',
    ],
    properties: {
      id: uuid,
      trip_id: uuid,
      driver_id: uuid,
      latitude: { type: 'string' },
      longitude: { type: 'string' },
      accuracy_m: { type: 'string' },
      captured_at: dateTime,
      received_at: dateTime,
    },
  },
});
const moneyResponse = { $ref: '#/components/schemas/MoneyMinor' };
const paymentRecord = object(
  ['id', 'purpose', 'method', 'status', 'amount_minor', 'demo', 'created_at'],
  {
    id: uuid,
    purpose: { type: 'string', enum: ['ADVANCE', 'BALANCE'] },
    method: {
      type: 'string',
      enum: ['UPI_SIMULATED', 'NEFT_SIMULATED', 'RTGS_SIMULATED'],
    },
    status: {
      type: 'string',
      enum: ['CREATED_DEMO', 'SUCCEEDED_DEMO', 'FAILED_DEMO'],
    },
    amount_minor: moneyResponse,
    transaction_reference: nullableString,
    demo: { type: 'boolean', const: true },
    created_at: dateTime,
  },
);
const notification = object(
  ['id', 'auth_user_id', 'kind', 'payload', 'read_at', 'created_at'],
  {
    id: uuid,
    auth_user_id: { type: 'string' },
    kind: { type: 'string' },
    payload: {
      type: 'object',
      additionalProperties: true,
      properties: {
        title: { type: 'string' },
        message: { type: 'string' },
        actionUrl: { type: 'string' },
      },
    },
    read_at: { type: ['string', 'null'], format: 'date-time' },
    created_at: dateTime,
  },
);
const invoiceLine = object(
  [
    'orderItemId',
    'title',
    'unitCode',
    'quantity',
    'unitPriceMinor',
    'goodsMinor',
    'hsnCode',
    'gstRateBp',
    'estimatedTaxMinor',
    'estimatedCgstMinor',
    'estimatedSgstMinor',
    'estimatedIgstMinor',
  ],
  {
    orderItemId: uuid,
    title: { type: 'string' },
    unitCode: { type: 'string' },
    quantity: { type: 'string' },
    unitPriceMinor: moneyResponse,
    goodsMinor: moneyResponse,
    hsnCode: { type: 'string' },
    gstRateBp: { type: 'integer', minimum: 0, maximum: 10000 },
    estimatedTaxMinor: moneyResponse,
    estimatedCgstMinor: moneyResponse,
    estimatedSgstMinor: moneyResponse,
    estimatedIgstMinor: moneyResponse,
  },
);
const invoiceSnapshot = object(
  [
    'documentStatus',
    'kind',
    'orderId',
    'orderRef',
    'orderStatus',
    'sellerBusinessId',
    'sellerName',
    'buyerBusinessId',
    'buyerName',
    'sellerGstin',
    'buyerGstin',
    'originStateCode',
    'placeOfSupplyStateCode',
    'illustrativeTaxType',
    'goodsSubtotalMinor',
    'illustrativeTaxMinor',
    'illustrativeTotalMinor',
    'lines',
    'notice',
  ],
  {
    documentStatus: { type: 'string', const: 'UNVERIFIED_DRAFT' },
    kind: { type: 'string', enum: ['PROFORMA', 'COMMERCIAL'] },
    orderId: uuid,
    orderRef: { type: 'string' },
    orderStatus: { type: 'string' },
    sellerBusinessId: uuid,
    sellerName: { type: 'string' },
    buyerBusinessId: uuid,
    buyerName: { type: 'string' },
    sellerGstin: nullableString,
    buyerGstin: nullableString,
    originStateCode: { type: 'string', pattern: '^[0-9]{2}$' },
    placeOfSupplyStateCode: { type: 'string', pattern: '^[0-9]{2}$' },
    illustrativeTaxType: { type: 'string', enum: ['IGST', 'CGST_SGST'] },
    goodsSubtotalMinor: moneyResponse,
    illustrativeTaxMinor: moneyResponse,
    illustrativeTotalMinor: moneyResponse,
    lines: { type: 'array', items: invoiceLine },
    notice: { type: 'string' },
  },
);
const invoiceDraft = object(
  [
    'id',
    'order_id',
    'seller_business_id',
    'kind',
    'version',
    'snapshot',
    'created_by',
    'created_at',
  ],
  {
    id: uuid,
    order_id: uuid,
    seller_business_id: uuid,
    kind: { type: 'string', enum: ['PROFORMA', 'COMMERCIAL'] },
    version: { type: 'integer', minimum: 1 },
    snapshot: invoiceSnapshot,
    created_by: { type: 'string' },
    created_at: dateTime,
  },
);
const offerTerms = {
  type: 'object',
  additionalProperties: true,
  properties: {
    lotId: uuid,
    quantity,
    unitPriceMinor: moneyInput,
    items: {
      type: 'array',
      minItems: 1,
      items: object(['lotId', 'quantity', 'unitPriceMinor', 'lineTotalMinor'], {
        lotId: uuid,
        unitCode: { type: 'string' },
        title: { type: 'string' },
        quantity,
        unitPriceMinor: moneyInput,
        lineTotalMinor: moneyResponse,
      }),
    },
    totalMinor: moneyResponse,
    validUntil: dateTime,
    message: { type: 'string' },
  },
};
const offerRow = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'lot_id',
    'seller_business_id',
    'buyer_business_id',
    'proposed_by_business_id',
    'accepted_version_id',
    'status',
    'valid_until',
    'total_minor',
    'currency',
    'version',
    'created_by_auth_user_id',
    'created_at',
    'updated_at',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    lot_id: uuid,
    seller_business_id: uuid,
    buyer_business_id: uuid,
    proposed_by_business_id: uuid,
    accepted_version_id: { type: ['string', 'null'], format: 'uuid' },
    status: {
      type: 'string',
      enum: [
        'DRAFT',
        'OPEN',
        'COUNTERED',
        'ACCEPTED',
        'REJECTED',
        'WITHDRAWN',
        'EXPIRED',
      ],
    },
    valid_until: dateTime,
    total_minor: moneyResponse,
    currency: { type: 'string', const: 'INR' },
    version: { type: 'integer', minimum: 1 },
    created_by_auth_user_id: { type: 'string' },
    created_at: dateTime,
    updated_at: dateTime,
  },
};
const offerItemResponse = object(
  [
    'id',
    'offer_id',
    'lot_id',
    'quantity',
    'unit_price_minor',
    'line_total_minor',
    'created_at',
  ],
  {
    id: uuid,
    offer_id: uuid,
    lot_id: uuid,
    quantity: {
      type: 'string',
      description: 'PostgreSQL numeric quantity, decimal string',
    },
    unit_price_minor: moneyResponse,
    line_total_minor: moneyResponse,
    created_at: dateTime,
  },
);
const offerMessage = object(
  [
    'id',
    'offer_id',
    'sender_business_id',
    'sender_auth_user_id',
    'message',
    'created_at',
  ],
  {
    id: uuid,
    offer_id: uuid,
    sender_business_id: uuid,
    sender_auth_user_id: { type: 'string' },
    sender_business_name: {
      type: 'string',
      description: 'Present on read responses; absent in the create response',
    },
    message: { type: 'string' },
    created_at: dateTime,
  },
);
const offerFeedRow = {
  ...offerRow,
  required: [
    ...offerRow.required,
    'items',
    'termsSnapshot',
    'termsVersionId',
    'versionNumber',
    'agreedQuantity',
    'agreedUnitPriceMinor',
    'advanceDueMinor',
    'orderId',
    'orderRef',
    'orderStatus',
    'orderAdvanceDueMinor',
    'paymentStatus',
    'advancePaymentRecord',
  ],
  properties: {
    ...offerRow.properties,
    items: { type: 'array', items: offerItemResponse },
    termsSnapshot: { ...offerTerms, type: ['object', 'null'] },
    termsVersionId: { type: ['string', 'null'], format: 'uuid' },
    versionNumber: { type: ['integer', 'null'] },
    agreedQuantity: { type: ['string', 'null'] },
    agreedUnitPriceMinor: { type: ['string', 'null'], pattern: '^[0-9]+$' },
    advanceDueMinor: moneyResponse,
    orderId: { type: ['string', 'null'], format: 'uuid' },
    orderRef: nullableString,
    orderStatus: nullableString,
    orderAdvanceDueMinor: { type: ['string', 'null'], pattern: '^[0-9]+$' },
    paymentStatus: {
      type: 'string',
      enum: [
        'NO_ORDER',
        'ORDER_CANCELLED',
        'AWAITING_ADVANCE',
        'ADVANCE_CREATED_DEMO',
        'ADVANCE_FAILED_DEMO',
        'ADVANCE_PAID_DEMO',
      ],
    },
    advancePaymentRecord: { ...paymentRecord, type: ['object', 'null'] },
  },
};
const offerVersion = object(
  [
    'id',
    'offer_id',
    'version_number',
    'proposed_by_business_id',
    'terms_snapshot',
    'accepted_by_auth_user_id',
    'accepted_at',
    'created_at',
  ],
  {
    id: uuid,
    offer_id: uuid,
    version_number: { type: 'integer', minimum: 1 },
    proposed_by_business_id: uuid,
    terms_snapshot: offerTerms,
    accepted_by_auth_user_id: nullableString,
    accepted_at: { type: ['string', 'null'], format: 'date-time' },
    created_at: dateTime,
  },
);
const offerFormalResponse = object(
  [
    'id',
    'offer_id',
    'responder_business_id',
    'responder_auth_user_id',
    'response_type',
    'message',
    'version_number',
    'created_at',
  ],
  {
    id: uuid,
    offer_id: uuid,
    responder_business_id: uuid,
    responder_auth_user_id: { type: 'string' },
    response_type: {
      type: 'string',
      enum: ['ACCEPT', 'COUNTEROFFER', 'REJECT'],
    },
    message: nullableString,
    version_number: { type: ['integer', 'null'], minimum: 1 },
    created_at: dateTime,
  },
);
const offerDetail = {
  ...offerFeedRow,
  required: [
    ...offerFeedRow.required,
    'versions',
    'responses',
    'messages',
    'messagesHasMore',
  ],
  properties: {
    ...offerFeedRow.properties,
    versions: { type: 'array', items: offerVersion },
    responses: { type: 'array', items: offerFormalResponse },
    messages: { type: 'array', maxItems: 50, items: offerMessage },
    messagesHasMore: { type: 'boolean' },
  },
};
const linkedPackingProfilesResponse = {
  type: 'array',
  items: object(
    [
      'profileId',
      'profileVersion',
      'isDefault',
      'name',
      'saleUnitCode',
      'archived',
      'declaration',
    ],
    {
      profileId: uuid,
      profileVersion: { type: 'integer', minimum: 1 },
      isDefault: { type: 'boolean' },
      name: { type: 'string' },
      saleUnitCode: { type: 'string' },
      archived: { type: 'boolean' },
      declaration: object(
        [
          'unitsPerPack',
          'packageType',
          'lengthMm',
          'widthMm',
          'heightMm',
          'grossWeightGrams',
          'stackable',
          'maxStackHeightMm',
        ],
        {
          unitsPerPack: { type: 'string' },
          packageType: { type: 'string' },
          lengthMm: { type: 'integer', minimum: 1 },
          widthMm: { type: 'integer', minimum: 1 },
          heightMm: { type: 'integer', minimum: 1 },
          grossWeightGrams: { type: 'integer', minimum: 1 },
          stackable: { type: 'boolean' },
          maxStackHeightMm: { type: ['integer', 'null'] },
        },
      ),
    },
  ),
};
const orderItemResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'order_id',
    'seller_business_id',
    'lot_id',
    'title_snapshot',
    'unit_code',
    'units_per_pack_snapshot',
    'quantity',
    'unit_price_minor',
    'line_total_minor',
  ],
  properties: {
    packing_profiles: linkedPackingProfilesResponse,
    id: uuid,
    order_id: uuid,
    seller_business_id: uuid,
    lot_id: uuid,
    title_snapshot: { type: 'string' },
    unit_code: { type: 'string' },
    units_per_pack_snapshot: {
      type: ['string', 'null'],
      description: 'Seller-declared listing units per package at order time',
    },
    quantity: {
      type: 'string',
      description: 'PostgreSQL numeric quantity, decimal string',
    },
    unit_price_minor: moneyResponse,
    line_total_minor: moneyResponse,
  },
};
const consignmentResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'order_id',
    'seller_business_id',
    'status',
    'origin',
    'destination',
    'goods_subtotal_minor',
    'freight_total_minor',
    'freightView',
    'total_minor',
    'advance_due_minor',
    'items',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    order_id: uuid,
    seller_business_id: uuid,
    status: { type: 'string' },
    delivery_receipt_ready: { type: 'boolean' },
    delivery_receipt_verified_at: {
      type: ['string', 'null'],
      format: 'date-time',
    },
    origin: { type: 'object', additionalProperties: true },
    destination: { type: 'object', additionalProperties: true },
    goods_subtotal_minor: moneyResponse,
    freight_total_minor: { anyOf: [moneyResponse, { type: 'null' }] },
    freightView: z.toJSONSchema(consignmentFreightViewSchema),
    total_minor: { anyOf: [moneyResponse, { type: 'null' }] },
    advance_due_minor: { anyOf: [moneyResponse, { type: 'null' }] },
    items: { type: 'array', items: orderItemResponse },
  },
};
const transportRequestResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'consignment_id',
    'owner_business_id',
    'status',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    consignment_id: uuid,
    owner_business_id: { type: ['string', 'null'], format: 'uuid' },
    packing_version: { type: ['integer', 'null'] },
    routing_revision: { type: 'integer' },
    is_cargo_ready: { type: 'boolean' },
    cargo_measurement_source: { type: ['string', 'null'] },
    status: {
      type: 'string',
      enum: ['OPEN', 'ACCEPTED', 'ASSIGNED', 'REJECTED', 'CANCELLED'],
    },
    accepted_at: { type: ['string', 'null'], format: 'date-time' },
  },
};
const transportRequestReadResponse = {
  ...transportRequestResponse,
  required: [
    ...transportRequestResponse.required,
    'freight_estimate',
    'freight_estimate_id',
    'freight_amount_minor',
    'freight_status',
    'packing_version',
    'routing_revision',
    'is_cargo_ready',
    'cargo_measurement_source',
  ],
  properties: {
    ...transportRequestResponse.properties,
    freight_amount_minor: {
      type: ['string', 'null'],
      pattern: '^\\d+$',
      description:
        'Exact paise; null when unavailable or stale. Never proof of payment.',
    },
    freight_estimate_id: { type: ['string', 'null'], format: 'uuid' },
    freight_status: {
      type: 'string',
      enum: ['ACCEPTED', 'INDICATIVE', 'STALE', 'UNAVAILABLE'],
    },
    freight_estimate: {
      type: ['object', 'null'],
      additionalProperties: true,
      required: ['id', 'amount_minor', 'source', 'accepted_at'],
      properties: {
        id: uuid,
        amount_minor: { type: 'string', pattern: '^\\d+$' },
        source: {
          type: 'string',
          enum: ['CARRIER_QUOTE', 'PLATFORM_TARIFF', 'DEMO'],
        },
        accepted_at: { type: ['string', 'null'], format: 'date-time' },
      },
    },
  },
};
const orderJourney = object(
  ['consignmentId', 'transportRequest', 'sellerDispatch', 'trip'],
  {
    consignmentId: uuid,
    transportRequest: {
      type: ['object', 'null'],
      additionalProperties: false,
      required: ['id', 'publicRef', 'status', 'fleetBusinessId'],
      properties: {
        id: uuid,
        publicRef: { type: 'string' },
        status: { type: 'string' },
        fleetBusinessId: { type: ['string', 'null'], format: 'uuid' },
      },
    },
    sellerDispatch: {
      type: ['object', 'null'],
      additionalProperties: true,
      properties: { id: uuid, status: { type: 'string' } },
    },
    trip: {
      type: ['object', 'null'],
      additionalProperties: true,
      required: [
        'id',
        'publicRef',
        'status',
        'assignment',
        'milestones',
        'loadEvents',
      ],
      properties: {
        id: uuid,
        publicRef: { type: 'string' },
        status: { type: 'string' },
        assignmentResolution: {
          type: 'string',
          enum: [
            'PENDING_ACK',
            'ACKNOWLEDGED',
            'COMPLETED',
            'CANCELLED',
            'UNASSIGNED',
            'UNAVAILABLE',
            'AMBIGUOUS',
          ],
        },
        assignment: {
          type: ['object', 'null'],
          additionalProperties: false,
          required: [
            'consignment_id',
            'id',
            'trip_id',
            'driver_id',
            'vehicle_id',
            'status',
            'created_at',
            'vehicle_registration',
            'driver_name',
          ],
          properties: {
            consignment_id: uuid,
            id: uuid,
            trip_id: uuid,
            driver_id: uuid,
            vehicle_id: uuid,
            status: { type: 'string' },
            created_at: dateTime,
            vehicle_registration: { type: ['string', 'null'] },
            driver_name: { type: ['string', 'null'] },
          },
        },
        assignmentHistory: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
        },
        milestones: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
        },
        loadEvents: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
        },
      },
    },
  },
);
orderJourney.properties.trip.required.push(
  'assignmentResolution',
  'assignmentHistory',
);
orderJourney.properties.trip.properties.assignmentHistory.items = {
  ...orderJourney.properties.trip.properties.assignment,
  type: 'object',
};
// Exactly one current journey per visible consignment; historical links are read-only.
orderJourney.required.push(
  'orderId',
  'tripResolution',
  'tripHistory',
  'transportRequestHistory',
);
orderJourney.properties.orderId = uuid;
const tripResolutionResponse = {
  oneOf: [
    object(['state', 'tripId'], {
      state: { type: 'string', enum: ['RESOLVED'] },
      tripId: uuid,
    }),
    object(['state'], {
      state: {
        type: 'string',
        enum: ['MISSING', 'AMBIGUOUS', 'INVALID', 'SELLER_MANAGED'],
      },
    }),
  ],
};
orderJourney.properties.tripResolution = tripResolutionResponse;
orderJourney.properties.tripHistory = {
  type: 'array',
  items: { ...orderJourney.properties.trip, type: 'object' },
};
orderJourney.properties.transportRequestHistory = {
  type: 'array',
  items: { ...orderJourney.properties.transportRequest, type: 'object' },
};
const referenceIdentity = object(['id', 'code', 'name'], {
  id: uuid,
  code: { type: 'string' },
  name: { type: 'string' },
});
const lotResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'seller_business_id',
    'title',
    'unit_code',
    'units_per_pack',
    'asking_price_minor',
    'available_qty',
    'minimum_order_qty',
    'status',
    'version',
  ],
  properties: {
    packing_profiles: linkedPackingProfilesResponse,
    id: uuid,
    public_ref: { type: 'string' },
    seller_business_id: uuid,
    commodity_id: { type: ['string', 'null'], format: 'uuid' },
    category_id: { type: ['string', 'null'], format: 'uuid' },
    category_name: nullableString,
    subcategory_name: nullableString,
    resolved_subcategory_name: nullableString,
    commodity_name: nullableString,
    title: { type: 'string' },
    description: nullableString,
    unit_code: { type: 'string' },
    units_per_pack: {
      type: ['string', 'null'],
      description: 'Seller-declared listing units per package',
    },
    asking_price_minor: moneyResponse,
    available_qty: {
      type: 'string',
      description: 'PostgreSQL numeric quantity',
    },
    minimum_order_qty: {
      type: 'string',
      description: 'PostgreSQL numeric quantity',
    },
    supply_mode: { type: 'string', enum: ['STOCKED', 'ON_DEMAND'] },
    origin_location: { type: ['object', 'null'], additionalProperties: true },
    lead_time_days: { type: ['integer', 'null'] },
    status: {
      type: 'string',
      enum: ['DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED'],
    },
    version: { type: 'integer', minimum: 1 },
    created_at: dateTime,
    updated_at: dateTime,
    seller_name: { type: 'string' },
    seller_status: { type: 'string' },
  },
};
const businessResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'name',
    'kind',
    'status',
    'created_by',
    'created_at',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    name: { type: 'string' },
    kind: { type: 'string', enum: ['VENDOR', 'FLEET_OWNER'] },
    status: {
      type: 'string',
      enum: ['PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED'],
    },
    created_by: { type: 'string' },
    created_at: dateTime,
    self_dispatch_enabled: { type: 'boolean' },
  },
};
const cartItemResponse = object(
  [
    'lot_id',
    'quantity',
    'added_at',
    'title',
    'unit_code',
    'units_per_pack',
    'asking_price_minor',
    'available_qty',
    'minimum_order_qty',
    'status',
    'version',
    'seller_business_id',
    'origin_location',
    'seller_business_name',
    'supply_mode',
  ],
  {
    lot_id: uuid,
    quantity: { type: 'string' },
    added_at: dateTime,
    title: { type: 'string' },
    unit_code: { type: 'string' },
    units_per_pack: { type: ['string', 'null'] },
    asking_price_minor: moneyResponse,
    available_qty: { type: 'string' },
    minimum_order_qty: { type: 'string' },
    status: { type: 'string' },
    version: { type: 'integer' },
    seller_business_id: uuid,
    origin_location: { type: ['object', 'null'], additionalProperties: true },
    seller_business_name: nullableString,
    supply_mode: { type: 'string', enum: ['STOCKED', 'ON_DEMAND'] },
  },
);
const subscriptionResponse = object(
  ['id', 'business_id', 'plan_id', 'status', 'starts_at', 'ends_at', 'demo'],
  {
    id: uuid,
    business_id: uuid,
    plan_id: { type: 'string' },
    status: { type: 'string', enum: ['ACTIVE_DEMO', 'EXPIRED', 'CANCELLED'] },
    starts_at: dateTime,
    ends_at: dateTime,
    demo: { type: 'boolean', const: true },
  },
);
const subscriptionTransaction = object(
  [
    'id',
    'subscription_id',
    'method',
    'amount_minor',
    'status',
    'demo',
    'created_at',
  ],
  {
    id: uuid,
    subscription_id: uuid,
    method: {
      type: 'string',
      enum: ['UPI_SIMULATED', 'NEFT_SIMULATED', 'RTGS_SIMULATED'],
    },
    amount_minor: moneyResponse,
    status: { type: 'string', enum: ['SUCCEEDED_DEMO', 'FAILED_DEMO'] },
    demo: { type: 'boolean', const: true },
    created_at: dateTime,
  },
);
const freightEstimateResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'consignment_id',
    'rate_card_id',
    'distance_m',
    'tolls_minor',
    'amount_minor',
    'source',
    'accepted_at',
    'created_at',
  ],
  properties: {
    id: uuid,
    consignment_id: uuid,
    rate_card_id: { type: ['string', 'null'], format: 'uuid' },
    distance_m: { type: ['integer', 'null'], minimum: 1 },
    tolls_minor: moneyResponse,
    amount_minor: moneyResponse,
    source: {
      type: 'string',
      enum: ['DEMO', 'CARRIER_QUOTE', 'PLATFORM_TARIFF'],
    },
    carrier_business_id: { type: ['string', 'null'], format: 'uuid' },
    quote_terms: nullableString,
    expires_at: { type: ['string', 'null'], format: 'date-time' },
    accepted_at: { type: ['string', 'null'], format: 'date-time' },
    created_at: dateTime,
    superseded_at: { type: ['string', 'null'], format: 'date-time' },
    replaces_estimate_id: { type: ['string', 'null'], format: 'uuid' },
    revision_reason: nullableString,
    route_provider: nullableString,
    route_profile: nullableString,
    route_observed_at: { type: ['string', 'null'], format: 'date-time' },
    route_truck_safe: { type: 'boolean' },
    route_duration_seconds: { type: ['integer', 'null'] },
    notice: { type: 'string' },
    pricing_snapshot: { type: ['object', 'null'], additionalProperties: true },
    buyerReapprovalRequired: { type: 'boolean' },
  },
};
const vehicleResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'owner_business_id',
    'registration_number',
    'body_type',
    'payload_kg',
    'volume_m3',
    'package_capacity',
    'status',
    'verification_status',
    'created_at',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    owner_business_id: uuid,
    registration_number: { type: 'string' },
    body_type: { type: 'string' },
    body_type_code: { type: ['string', 'null'] },
    fuel_type: { type: ['string', 'null'] },
    payload_kg: { type: 'string' },
    volume_m3: { type: 'string' },
    package_capacity: { type: 'string' },
    refrigerated: { type: 'boolean' },
    hazmat_permitted: { type: 'boolean' },
    max_cargo_length_m: { type: ['string', 'null'] },
    vehicle_model_id: { type: ['string', 'null'], format: 'uuid' },
    status: { type: 'string' },
    verification_status: { type: 'string' },
    created_at: dateTime,
    archived_at: { type: ['string', 'null'], format: 'date-time' },
  },
};
const driverResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'full_name',
    'phone_e164',
    'email',
    'status',
    'kyc_status',
    'duty_status',
    'duty_status_updated_at',
    'assigned_vehicle_id',
    'created_at',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    owner_business_id: uuid,
    full_name: { type: 'string' },
    phone_e164: phone,
    email: { type: ['string', 'null'], format: 'email' },
    status: { type: 'string' },
    kyc_status: { type: 'string' },
    duty_status: {
      type: 'string',
      enum: ['on_duty', 'off_duty', 'on_trip', 'break'],
    },
    duty_status_updated_at: dateTime,
    assigned_vehicle_id: { type: ['string', 'null'], format: 'uuid' },
    kyc_submitted_at: { type: ['string', 'null'], format: 'date-time' },
    created_at: dateTime,
    archived_at: { type: ['string', 'null'], format: 'date-time' },
  },
};
const manualReadinessProperties = {
  manualReviewReady: { type: 'boolean' },
  manualReviewCheckedAt: dateTime,
  manualReviewBlockers: { type: 'array', items: { type: 'string' } },
};
const withManualReadiness = (schema) => ({
  ...schema,
  required: [...schema.required, ...Object.keys(manualReadinessProperties)],
  properties: { ...schema.properties, ...manualReadinessProperties },
});
const tripResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'owner_business_id',
    'planned_vehicle_id',
    'status',
    'planned_start_at',
    'planned_end_at',
    'version',
    'created_at',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    owner_business_id: uuid,
    planned_vehicle_id: { type: ['string', 'null'], format: 'uuid' },
    status: { type: 'string' },
    planned_start_at: dateTime,
    planned_end_at: dateTime,
    version: { type: 'integer' },
    created_at: dateTime,
  },
};
const assignmentResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'trip_id',
    'driver_id',
    'vehicle_id',
    'status',
    'acknowledgement_due_at',
    'created_at',
  ],
  properties: {
    id: uuid,
    trip_id: uuid,
    driver_id: uuid,
    vehicle_id: uuid,
    status: { type: 'string' },
    acknowledgement_due_at: dateTime,
    acknowledged_at: { type: ['string', 'null'], format: 'date-time' },
    assigned_by: { type: 'string' },
    created_at: dateTime,
    trip_ref: { type: 'string' },
    trip_status: { type: 'string' },
    driver_name: { type: 'string' },
    vehicle_registration: nullableString,
    planned_start_at: dateTime,
    planned_end_at: dateTime,
  },
};
const corridorResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'fleet_business_id',
    'origin_city',
    'destination_city',
    'radius_m',
  ],
  properties: {
    id: uuid,
    fleet_business_id: uuid,
    origin_city: { type: 'string' },
    destination_city: { type: 'string' },
    radius_m: { type: 'integer' },
    version: { type: 'integer', minimum: 1 },
    origin_location_id: { type: ['string', 'null'], format: 'uuid' },
    destination_location_id: { type: ['string', 'null'], format: 'uuid' },
    origin_location_version: { type: ['integer', 'null'] },
    destination_location_version: { type: ['integer', 'null'] },
    origin_current_version: { type: ['integer', 'null'] },
    destination_current_version: { type: ['integer', 'null'] },
    origin_location: { type: ['object', 'null'], additionalProperties: true },
    destination_location: {
      type: ['object', 'null'],
      additionalProperties: true,
    },
    origin_geog: nullableString,
    destination_geog: nullableString,
  },
};
const rfqResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'buyer_business_id',
    'status',
    'response_due_at',
    'published_at',
    'created_at',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    buyer_business_id: uuid,
    created_by_auth_user_id: { type: 'string' },
    status: {
      type: 'string',
      enum: ['DRAFT', 'OPEN', 'CLOSED', 'AWARDED', 'CANCELLED'],
    },
    response_due_at: dateTime,
    published_at: { type: ['string', 'null'], format: 'date-time' },
    awarded_bid_id: { type: ['string', 'null'], format: 'uuid' },
    version: { type: 'integer' },
    created_at: dateTime,
    updated_at: dateTime,
  },
};
const rfqItemResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'rfq_id',
    'title',
    'quantity',
    'unit_code',
    'specifications',
    'created_at',
  ],
  properties: {
    id: uuid,
    rfq_id: uuid,
    title: { type: 'string' },
    commodity_id: { type: ['string', 'null'], format: 'uuid' },
    lot_id: { type: ['string', 'null'], format: 'uuid' },
    quantity: { type: 'string' },
    unit_code: { type: 'string' },
    specifications: { type: 'object', additionalProperties: true },
    created_at: dateTime,
  },
};
const rfqBidResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'rfq_id',
    'seller_business_id',
    'status',
    'valid_until',
    'total_minor',
    'currency',
    'created_at',
  ],
  properties: {
    origin_location: { type: ['object', 'null'], additionalProperties: true },
    id: uuid,
    rfq_id: uuid,
    seller_business_id: uuid,
    submitted_by_auth_user_id: { type: 'string' },
    status: {
      type: 'string',
      enum: ['SUBMITTED', 'WITHDRAWN', 'ACCEPTED', 'REJECTED'],
    },
    valid_until: dateTime,
    total_minor: moneyResponse,
    currency: { type: 'string', const: 'INR' },
    version: { type: 'integer' },
    created_at: dateTime,
    updated_at: dateTime,
  },
};
const rfqBidItemResponse = object(
  [
    'id',
    'rfq_id',
    'bid_id',
    'rfq_item_id',
    'quantity',
    'unit_price_minor',
    'line_total_minor',
    'created_at',
  ],
  {
    id: uuid,
    rfq_id: uuid,
    bid_id: uuid,
    rfq_item_id: uuid,
    quantity: { type: 'string' },
    unit_price_minor: moneyResponse,
    line_total_minor: moneyResponse,
    created_at: dateTime,
  },
);
const orderResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'buyer_business_id',
    'status',
    'goods_subtotal_minor',
    'freight_total_minor',
    'charges_minor',
    'total_minor',
    'advance_due_minor',
    'version',
    'placed_at',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    buyer_business_id: uuid,
    offer_id: { type: ['string', 'null'], format: 'uuid' },
    advance_schedule: {
      type: 'string',
      enum: ['LEGACY_GOODS_20_FREIGHT_FULL', 'UPFRONT_20_TOTAL'],
    },
    status: { type: 'string' },
    goods_subtotal_minor: moneyResponse,
    freight_total_minor: moneyResponse,
    charges_minor: moneyResponse,
    total_minor: moneyResponse,
    advance_due_minor: moneyResponse,
    version: { type: 'integer' },
    placed_at: dateTime,
  },
};
const tripChangeApprovalResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'trip_id',
    'assignment_id',
    'business_id',
    'status',
    'reason',
    'requested_at',
  ],
  properties: {
    id: uuid,
    trip_id: uuid,
    assignment_id: uuid,
    business_id: uuid,
    status: {
      type: 'string',
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUPERSEDED'],
    },
    reason: { type: 'string' },
    requested_at: dateTime,
    approved_at: { type: ['string', 'null'], format: 'date-time' },
    approved_by_auth_user_id: nullableString,
    rejected_at: { type: ['string', 'null'], format: 'date-time' },
    rejected_by_auth_user_id: nullableString,
    rejection_reason: nullableString,
  },
};
const consignmentRow = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'public_ref',
    'order_id',
    'seller_business_id',
    'status',
    'origin',
    'destination',
  ],
  properties: {
    id: uuid,
    public_ref: { type: 'string' },
    order_id: uuid,
    seller_business_id: uuid,
    status: { type: 'string' },
    origin: { type: 'object', additionalProperties: true },
    destination: { type: 'object', additionalProperties: true },
    is_cargo_ready: { type: 'boolean' },
    cargo_measurement_source: {
      type: ['string', 'null'],
      enum: ['PROVISIONAL', 'SELLER_CONFIRMED', 'DEMO_BUYER_CONFIRMED', null],
    },
    target_pickup_at: { type: ['string', 'null'], format: 'date-time' },
    pickup_timing_source: {
      type: 'string',
      enum: [
        'LEGACY_UNSPECIFIED',
        'UNSCHEDULED',
        'LISTING_LEAD_TIME',
        'AGREED_WINDOW',
      ],
    },
    scheduled_delivery_at: { type: ['string', 'null'], format: 'date-time' },
    weight_kg: { type: ['string', 'null'] },
    volume_m3: { type: ['string', 'null'] },
    package_count: { type: ['integer', 'null'] },
    package_equivalent: { type: ['string', 'null'] },
    version: { type: 'integer' },
  },
};
const sellerDispatchResponse = object(
  [
    'id',
    'consignment_id',
    'order_id',
    'seller_business_id',
    'vehicle_registration',
    'driver_name',
    'driver_phone_e164',
    'status',
    'proof_reference',
    'receiver_name',
    'dispatched_by',
    'dispatched_at',
    'submitted_at',
    'confirmed_by',
    'confirmed_at',
  ],
  {
    id: uuid,
    consignment_id: uuid,
    order_id: uuid,
    seller_business_id: uuid,
    vehicle_registration: { type: 'string' },
    driver_name: { type: 'string' },
    driver_phone_e164: phone,
    status: { type: 'string' },
    proof_reference: nullableString,
    receiver_name: nullableString,
    dispatched_by: { type: 'string' },
    dispatched_at: dateTime,
    submitted_at: { type: ['string', 'null'], format: 'date-time' },
    confirmed_by: nullableString,
    confirmed_at: { type: ['string', 'null'], format: 'date-time' },
  },
);
const demoEwayResponse = object(
  [
    'id',
    'consignmentId',
    'tripId',
    'ewayBillNumber',
    'demoReference',
    'generatedDate',
    'validUpto',
    'status',
    'originPincode',
    'destinationPincode',
    'vehicleNumber',
    'hsnCode',
    'qrCodeUrl',
    'documentDownloadUrl',
    'official',
    'simulated',
    'notice',
  ],
  {
    id: uuid,
    consignmentId: uuid,
    tripId: { type: ['string', 'null'], format: 'uuid' },
    ewayBillNumber: { type: 'null' },
    demoReference: { type: 'string' },
    generatedDate: dateTime,
    validUpto: dateTime,
    status: {
      type: 'string',
      enum: ['SIMULATED', 'EXPIRED_DEMO', 'CANCELLED_DEMO'],
    },
    originPincode: { type: 'string', pattern: '^[0-9]{6}$' },
    destinationPincode: { type: 'string', pattern: '^[0-9]{6}$' },
    vehicleNumber: nullableString,
    hsnCode: nullableString,
    qrCodeUrl: { type: 'null' },
    documentDownloadUrl: { type: 'null' },
    official: { type: 'boolean', const: false },
    simulated: { type: 'boolean', const: true },
    notice: { type: 'string' },
  },
);
const evidenceResponse = object(
  [
    'id',
    'trip_id',
    'driver_id',
    'kind',
    'storage_path',
    'media_asset_id',
    'metadata',
    'created_at',
  ],
  {
    id: uuid,
    trip_id: uuid,
    driver_id: uuid,
    kind: { type: 'string' },
    storage_path: { type: 'string' },
    media_asset_id: uuid,
    metadata: { type: 'object', additionalProperties: true },
    created_at: dateTime,
  },
);
const loadEventResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'trip_id',
    'consignment_id',
    'driver_id',
    'kind',
    'planned_weight_kg',
    'actual_weight_kg',
    'planned_package_count',
    'actual_package_count',
    'status',
    'evidence_id',
    'created_at',
  ],
  properties: {
    id: uuid,
    trip_id: uuid,
    consignment_id: uuid,
    driver_id: uuid,
    kind: { type: 'string', enum: ['LOAD', 'UNLOAD'] },
    planned_weight_kg: { type: 'string' },
    actual_weight_kg: { type: 'string' },
    planned_package_count: { type: 'integer' },
    actual_package_count: { type: 'integer' },
    status: { type: 'string' },
    evidence_id: { type: ['string', 'null'], format: 'uuid' },
    variance_note: nullableString,
    can_correct: { type: 'boolean' },
    split_drop_id: { type: ['string', 'null'], format: 'uuid' },
    split_drop: {
      type: ['object', 'null'],
      properties: {
        sequence: { type: 'integer', minimum: 0 },
        address: { type: 'object', additionalProperties: true },
      },
      additionalProperties: false,
    },
    correction_revision: { type: 'integer', minimum: 0 },
    correction_reason: nullableString,
    resolution_note: nullableString,
    resolved_by: nullableString,
    resolved_at: { type: ['string', 'null'], format: 'date-time' },
    created_at: dateTime,
    weight_assessment: { type: ['object', 'null'], additionalProperties: true },
    weightAssessment: { type: 'object', additionalProperties: true },
  },
};
const loadEventItemResponse = object(
  [
    'id',
    'load_event_id',
    'order_item_id',
    'planned_quantity',
    'actual_quantity',
    'created_at',
  ],
  {
    id: uuid,
    load_event_id: uuid,
    order_item_id: uuid,
    planned_quantity: { type: 'string' },
    actual_quantity: { type: 'string' },
    created_at: dateTime,
  },
);
const incidentResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'trip_id',
    'reported_by',
    'category',
    'description',
    'status',
    'created_at',
    'response_due_at',
    'evidence_ids',
  ],
  properties: {
    id: uuid,
    trip_id: uuid,
    reported_by: { type: 'string' },
    category: { type: 'string' },
    description: { type: 'string' },
    status: { type: 'string', enum: ['OPEN', 'RESPONDED', 'RESOLVED'] },
    created_at: dateTime,
    response_due_at: dateTime,
    evidence_ids: { type: 'array', items: uuid },
  },
};
const incidentUpdateResponse = object(
  ['id', 'incident_id', 'actor_user_id', 'message', 'created_at'],
  {
    id: uuid,
    incident_id: uuid,
    actor_user_id: { type: 'string' },
    message: { type: 'string' },
    created_at: dateTime,
  },
);
const orderDisputeResponse = {
  type: 'object',
  additionalProperties: true,
  required: [
    'id',
    'order_id',
    'consignment_id',
    'buyer_business_id',
    'seller_business_id',
    'reported_by_business_id',
    'reported_by_auth_user_id',
    'category',
    'title',
    'description',
    'desired_outcome',
    'status',
    'triage_due_at',
    'created_at',
    'updated_at',
  ],
  properties: {
    id: uuid,
    order_id: uuid,
    consignment_id: uuid,
    buyer_business_id: uuid,
    seller_business_id: uuid,
    reported_by_business_id: uuid,
    reported_by_auth_user_id: { type: 'string' },
    category: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    desired_outcome: { type: 'string' },
    status: { type: 'string' },
    triage_due_at: dateTime,
    created_at: dateTime,
    updated_at: dateTime,
    order_public_ref: { type: 'string' },
  },
};
const orderDisputeUpdateResponse = object(
  [
    'id',
    'dispute_id',
    'author_business_id',
    'author_auth_user_id',
    'message',
    'created_at',
  ],
  {
    id: uuid,
    dispute_id: uuid,
    author_business_id: uuid,
    author_auth_user_id: { type: 'string' },
    message: { type: 'string' },
    created_at: dateTime,
  },
);
const tripExceptionResponse = object(
  [
    'id',
    'trip_id',
    'assignment_id',
    'driver_id',
    'reported_by_auth_user_id',
    'kind',
    'description',
    'status',
    'resolution_note',
    'resolved_by_auth_user_id',
    'created_at',
    'resolved_at',
  ],
  {
    id: uuid,
    trip_id: uuid,
    assignment_id: uuid,
    driver_id: uuid,
    reported_by_auth_user_id: { type: 'string' },
    kind: {
      type: 'string',
      enum: ['BREAKDOWN', 'DRIVER_UNAVAILABLE', 'DELAY', 'SAFETY', 'OTHER'],
    },
    description: { type: 'string' },
    status: { type: 'string', enum: ['OPEN', 'RESOLVED'] },
    resolution_note: nullableString,
    resolved_by_auth_user_id: nullableString,
    created_at: dateTime,
    resolved_at: { type: ['string', 'null'], format: 'date-time' },
  },
);
const driverSupportRequestResponse = object(
  [
    'id',
    'client_request_id',
    'driver_id',
    'trip_id',
    'category',
    'subject',
    'description',
    'status',
    'created_at',
    'updated_at',
  ],
  {
    id: uuid,
    client_request_id: uuid,
    driver_id: uuid,
    trip_id: { type: ['string', 'null'], format: 'uuid' },
    category: {
      type: 'string',
      enum: ['general', 'breakdown', 'weighbridge', 'documentation'],
    },
    subject: { type: 'string' },
    description: { type: 'string' },
    status: { type: 'string', enum: ['OPEN', 'IN_REVIEW', 'RESOLVED'] },
    created_at: dateTime,
    updated_at: dateTime,
  },
);

const shipmentContactLocation = {
  type: 'object',
  additionalProperties: true,
  required: [
    'contactName',
    'contactPhone',
    'contactRole',
    'contactSource',
    'contactAvailability',
    'contactPhoneVerification',
    'contactCapturedAt',
  ],
  properties: {
    contactName: { type: ['string', 'null'] },
    contactPhone: { type: ['string', 'null'] },
    contactRole: { type: 'string', enum: ['SELLER_PICKUP', 'BUYER_DELIVERY'] },
    contactSource: {
      type: 'string',
      enum: [
        'BUSINESS_DEFAULT',
        'BOOKING_OVERRIDE',
        'BOOKING_UPDATE',
        'MISSING',
        'LEGACY_LOCATION',
      ],
    },
    contactAvailability: {
      type: 'string',
      enum: ['AVAILABLE', 'MISSING_PHONE'],
    },
    contactPhoneVerification: {
      type: 'string',
      enum: ['ACCOUNT_MATCH', 'UNVERIFIED', 'MISSING'],
    },
    contactCapturedAt: { type: ['string', 'null'], format: 'date-time' },
  },
};

const reviewResponse = object(
  [
    'id',
    'consignmentId',
    'reviewerBusinessId',
    'subjectBusinessId',
    'overall',
    'communication',
    'timeliness',
    'comment',
    'status',
    'version',
    'createdAt',
    'updatedAt',
  ],
  {
    id: uuid,
    consignmentId: uuid,
    reviewerBusinessId: uuid,
    subjectBusinessId: uuid,
    overall: { type: 'integer', minimum: 1, maximum: 5 },
    communication: { type: 'integer', minimum: 1, maximum: 5 },
    timeliness: { type: 'integer', minimum: 1, maximum: 5 },
    comment: { type: ['string', 'null'] },
    status: { type: 'string', enum: ['PENDING', 'PUBLISHED', 'HIDDEN'] },
    version: { type: 'integer', minimum: 1 },
    createdAt: dateTime,
    updatedAt: dateTime,
  },
);
const reviewRevisionResponse = object(
  [
    'version',
    'overall',
    'communication',
    'timeliness',
    'comment',
    'status',
    'changed_by',
    'change_reason',
    'created_at',
  ],
  {
    version: { type: 'integer', minimum: 1 },
    overall: { type: 'integer', minimum: 1, maximum: 5 },
    communication: { type: 'integer', minimum: 1, maximum: 5 },
    timeliness: { type: 'integer', minimum: 1, maximum: 5 },
    comment: { type: ['string', 'null'] },
    status: { type: 'string', enum: ['PENDING', 'PUBLISHED', 'HIDDEN'] },
    changed_by: { type: 'string' },
    change_reason: { type: 'string' },
    created_at: dateTime,
  },
);
const packetEntryResponse = object(
  [
    'kind',
    'status',
    'source',
    'official',
    'issuerBusinessId',
    'version',
    'documentId',
    'expiresAt',
    'downloadUrl',
    'notice',
  ],
  {
    kind: {
      type: 'string',
      enum: ['INVOICE_DRAFT', 'E_WAY_BILL', 'LR_BILTY', 'E_POD'],
    },
    status: {
      type: 'string',
      enum: [
        'AVAILABLE_DRAFT',
        'AVAILABLE',
        'MISSING',
        'SIMULATED',
        'EXPIRED_SIMULATION',
        'RESTRICTED',
        'PENDING_HANDOFF',
        'UNDECIDED',
        'NOT_REQUIRED',
        'UPLOAD_PENDING',
        'PARTY_SUPPLIED',
        'MANUALLY_REVIEWED',
        'EXPIRED',
        'REJECTED',
        'CANCELLED',
      ],
    },
    source: {
      type: 'string',
      enum: [
        'SELLER_DRAFT',
        'SIMULATION',
        'CONFIRMED_HANDOFF',
        'PARTY_SUPPLIED',
        'NONE',
      ],
    },
    official: { type: 'boolean', const: false },
    issuerBusinessId: { type: ['string', 'null'], format: 'uuid' },
    version: { type: ['integer', 'null'], minimum: 1 },
    documentId: { type: ['string', 'null'], format: 'uuid' },
    expiresAt: { type: ['string', 'null'], format: 'date-time' },
    downloadUrl: nullableString,
    notice: { type: 'string' },
    history: {
      type: 'array',
      items: object(['documentId', 'version', 'status', 'downloadUrl'], {
        documentId: uuid,
        version: { type: 'integer', minimum: 1 },
        status: {
          type: 'string',
          enum: ['SUPERSEDED_DRAFT', 'OTHER_KIND_DRAFT', 'SUPERSEDED'],
        },
        downloadUrl: { type: 'string' },
      }),
    },
  },
);
const packetResponse = object(
  ['tripId', 'revision', 'generatedAt', 'consignments'],
  {
    tripId: uuid,
    revision: { type: 'string', pattern: '^[0-9a-f]{64}$' },
    generatedAt: dateTime,
    road: {
      type: ['object', 'null'],
      additionalProperties: true,
      properties: {
        tripVersion: { type: 'integer' },
        status: { type: 'string', enum: ['AVAILABLE', 'INCOMPLETE'] },
        distanceM: { type: ['integer', 'null'] },
        legs: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
        },
        notice: { type: 'string' },
      },
    },
    consignments: {
      type: 'array',
      items: object(['consignmentId', 'consignmentRef', 'documents'], {
        consignmentId: uuid,
        consignmentRef: { type: 'string' },
        bookedOrigin: { type: 'object', additionalProperties: true },
        bookedDestination: { type: 'object', additionalProperties: true },
        documents: { type: 'array', items: packetEntryResponse },
      }),
    },
  },
);
const splitAllocationView = runtimeInputSchema(
  splitPlanViewSchema.shape.drops.element.extend({ consignmentId: z.uuid() }),
);
const stopPlanResponse = object(['data'], {
  data: object(['tripId', 'tripVersion', 'executionState', 'stops', 'legs'], {
    tripId: uuid,
    tripVersion: { type: 'integer', minimum: 1 },
    executionState: { type: 'string', const: 'PLANNED_ONLY' },
    stops: {
      type: 'array',
      items: object(
        [
          'id',
          'sequence',
          'kind',
          'address',
          'pickupConsignmentIds',
          'dropConsignmentIds',
          'onboardBeforeConsignmentIds',
          'onboardAfterConsignmentIds',
        ],
        {
          id: uuid,
          sequence: { type: 'integer', minimum: 0 },
          kind: { type: 'string', enum: ['PICKUP', 'DROP', 'WAYPOINT'] },
          address: { type: 'object', additionalProperties: true },
          pickupConsignmentIds: { type: 'array', items: uuid },
          dropConsignmentIds: { type: 'array', items: uuid },
          partialDropConsignmentIds: { type: 'array', items: uuid },
          splitDropId: uuid,
          splitDrop: splitAllocationView,
          onboardBeforeConsignmentIds: { type: 'array', items: uuid },
          onboardAfterConsignmentIds: { type: 'array', items: uuid },
        },
      ),
    },
    legs: {
      type: 'array',
      items: object(
        [
          'id',
          'sequence',
          'fromStopId',
          'toStopId',
          'distanceM',
          'source',
          'routeVersion',
          'consignmentIds',
          'plannedWeightKg',
          'plannedVolumeM3',
          'plannedPackageEquivalent',
        ],
        {
          id: uuid,
          sequence: { type: 'integer', minimum: 0 },
          fromStopId: uuid,
          toStopId: uuid,
          distanceM: { type: ['integer', 'null'], minimum: 0 },
          source: { type: 'string' },
          routeVersion: { type: ['integer', 'null'], minimum: 1 },
          consignmentIds: { type: 'array', items: uuid },
          plannedWeightKg: { type: 'number', minimum: 0 },
          plannedVolumeM3: { type: 'number', minimum: 0 },
          plannedPackageEquivalent: { type: 'number', minimum: 0 },
        },
      ),
    },
  }),
});
const responseSchemas = {
  'GET /api/v1/feedback': object(['data'], {
    data: runtimeInputSchema(feedbackPage),
  }),
  'GET /api/v1/platform/feedback': object(['data'], {
    data: runtimeInputSchema(feedbackPage),
  }),
  'GET /api/v1/feedback/:param': object(['data'], {
    data: runtimeInputSchema(feedbackDetail),
  }),
  'GET /api/v1/platform/feedback/:param': object(['data'], {
    data: runtimeInputSchema(feedbackDetail),
  }),
  'POST /api/v1/feedback': object(['data'], {
    data: runtimeInputSchema(feedbackDetail),
  }),
  'POST /api/v1/feedback/:param/actions': object(['data'], {
    data: runtimeInputSchema(feedbackDetail),
  }),
  'POST /api/v1/platform/feedback/:param/actions': object(['data'], {
    data: runtimeInputSchema(feedbackDetail),
  }),
  'POST /api/v1/checkout/freight-preview': runtimeInputSchema(
    z.object({ data: checkoutFreightPreviewResultSchema }),
  ),
  'POST /api/v1/trips/:param/route/correction-window': runtimeInputSchema(
    z.object({
      data: z.object({
        tripId: z.uuid(),
        version: z.number().int(),
        plannedStartAt: z.string(),
        plannedEndAt: z.string(),
      }),
    }),
  ),
  'GET /api/v1/businesses/:param/destination-changes': runtimeInputSchema(
    z.object({ data: z.array(destinationChangeRecordSchema) }),
  ),
  'POST /api/v1/consignments/:param/destination-changes': runtimeInputSchema(
    z.object({ data: destinationChangeRecordSchema }),
  ),
  'POST /api/v1/consignments/:param/origin-changes': runtimeInputSchema(
    z.object({ data: destinationChangeRecordSchema }),
  ),
  'POST /api/v1/destination-changes/:param/decisions': runtimeInputSchema(
    z.object({ data: destinationChangeRecordSchema }),
  ),
  'GET /api/v1/consignments/:param/address-context': runtimeInputSchema(
    z.object({
      data: z.object({
        id: z.uuid(),
        version: z.number().int(),
        status: z.string(),
        buyer_business_id: z.uuid(),
        seller_business_id: z.uuid(),
        origin: z.record(z.string(), z.unknown()),
        destination: z.record(z.string(), z.unknown()),
      }),
    }),
  ),
  'POST /api/v1/trips/:param/route/remediate': runtimeInputSchema(
    z.object({
      data: z.object({
        tripId: z.uuid(),
        version: z.number().int(),
        requiresRoadReplan: z.literal(true),
        requiresFreightAcceptance: z.literal(true),
      }),
    }),
  ),
  'GET /api/v1/trips/:param/route/address-audit': runtimeInputSchema(
    z.object({
      data: z.object({
        trip: z.object({
          id: z.uuid(),
          version: z.number().int(),
          status: z.string(),
          planned_vehicle_id: z.uuid().nullable(),
          planned_start_at: z.string(),
          planned_end_at: z.string(),
        }),
        linkage: z.object({
          status: z.enum(['MATCHES_BOOKING', 'REQUIRES_REVIEW']),
          code: z.string().optional(),
        }),
        stops: z.array(z.record(z.string(), z.unknown())),
        legs: z.array(z.record(z.string(), z.unknown())),
        memberships: z.array(z.record(z.string(), z.unknown())),
        revisions: z.array(z.record(z.string(), z.unknown())),
        cargo: z.array(
          z.object({
            id: z.uuid(),
            version: z.number().int(),
            origin: z.record(z.string(), z.unknown()),
            destination: z.record(z.string(), z.unknown()),
            coordinatesUnverified: z.boolean(),
          }),
        ),
        notice: z.string(),
      }),
    }),
  ),
  'GET /api/v1/trips/:param/stop-plan': stopPlanResponse,
  'GET /api/v1/driver/trips/:param/stop-plan': stopPlanResponse,
  'GET /api/v1/consignments/:param/packing-plan': object(['data'], {
    data: {
      type: 'object',
      additionalProperties: true,
      required: ['consignmentId', 'status'],
      properties: {
        consignmentId: uuid,
        status: {
          type: 'string',
          enum: ['MISSING_SELLER_DECLARATION', 'SELLER_DECLARED_PLANNING'],
        },
        version: { type: 'integer', minimum: 1 },
        lines: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
        },
      },
    },
  }),
  'PUT /api/v1/consignments/:param/packing-plan': object(['data'], {
    data: {
      type: 'object',
      additionalProperties: true,
      required: [
        'consignment_id',
        'version',
        'lines',
        'package_count',
        'gross_weight_kg_upper_bound',
        'volume_m3',
        'status',
        'consignmentVersion',
        'finalPackedMeasurementRequired',
      ],
      properties: {
        consignment_id: uuid,
        version: { type: 'integer', minimum: 1 },
        lines: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          items: { type: 'object', additionalProperties: true },
        },
        package_count: { type: 'integer', minimum: 1 },
        gross_weight_kg_upper_bound: { type: 'string' },
        volume_m3: { type: 'string' },
        status: { type: 'string', const: 'SELLER_DECLARED_PLANNING' },
        consignmentVersion: { type: 'integer', minimum: 1 },
        finalPackedMeasurementRequired: { type: 'boolean', const: false },
      },
    },
  }),
  'GET /api/v1/packing/profiles': object(['data'], {
    data: {
      type: 'array',
      maxItems: 100,
      items: {
        type: 'object',
        additionalProperties: true,
        required: [
          'id',
          'seller_business_id',
          'sale_unit_code',
          'name',
          'current_version',
          'package_type',
          'units_per_pack',
        ],
        properties: {
          id: uuid,
          seller_business_id: uuid,
          sale_unit_code: { type: 'string' },
          name: { type: 'string' },
          current_version: { type: 'integer', minimum: 1 },
          package_type: { type: 'string' },
          units_per_pack: { type: 'string' },
        },
      },
    },
  }),
  'POST /api/v1/packing/profiles': object(['data'], {
    data: {
      type: 'object',
      additionalProperties: true,
      required: [
        'id',
        'seller_business_id',
        'sale_unit_code',
        'name',
        'current_version',
        'declaration',
      ],
      properties: {
        id: uuid,
        seller_business_id: uuid,
        sale_unit_code: { type: 'string' },
        name: { type: 'string' },
        current_version: { type: 'integer', minimum: 1 },
        declaration: { type: 'object', additionalProperties: true },
      },
    },
  }),
  'PUT /api/v1/packing/profiles/:param': object(['data'], {
    data: {
      type: 'object',
      additionalProperties: true,
      required: [
        'id',
        'seller_business_id',
        'sale_unit_code',
        'name',
        'current_version',
        'declaration',
      ],
      properties: {
        id: uuid,
        seller_business_id: uuid,
        sale_unit_code: { type: 'string' },
        name: { type: 'string' },
        current_version: { type: 'integer', minimum: 1 },
        declaration: { type: 'object', additionalProperties: true },
      },
    },
  }),
  'GET /api/v1/businesses/:param/locations': object(['data'], {
    data: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  }),
  'GET /api/v1/businesses/:param/locations/:param/versions': object(
    ['data', 'currentVersion'],
    {
      data: {
        type: 'array',
        items: { type: 'object', additionalProperties: true },
      },
      currentVersion: { type: 'integer', minimum: 1 },
    },
  ),
  'POST /api/v1/businesses/:param/locations': object(['data', 'notice'], {
    data: { type: 'object', additionalProperties: true },
    notice: { type: 'string' },
  }),
  'PATCH /api/v1/businesses/:param/locations/:param': object(
    ['data', 'notice'],
    {
      data: { type: 'object', additionalProperties: true },
      notice: { type: 'string' },
    },
  ),
  'POST /api/v1/businesses/:param/locations/:param/confirm': object(
    ['data', 'notice'],
    {
      data: { type: 'object', additionalProperties: true },
      notice: { type: 'string' },
    },
  ),
  'GET /api/v1/trips/:param/document-packet': object(['data'], {
    data: packetResponse,
  }),
  'GET /api/v1/trips/:param/consignments/:param/document-packet': object(
    ['data'],
    { data: packetResponse },
  ),
  'POST /api/v1/trips/:param/consignments/:param/epod': object(
    ['data', 'replayed'],
    {
      data: { type: 'object', additionalProperties: true },
      replayed: { type: 'boolean' },
    },
  ),
  'GET /api/v1/consignments/:param/weight-policies': object(
    ['data', 'activePolicyId'],
    {
      data: {
        type: 'array',
        items: { type: 'object', additionalProperties: true },
      },
      activePolicyId: { type: ['string', 'null'], format: 'uuid' },
    },
  ),
  'POST /api/v1/consignments/:param/weight-policies': object(['data'], {
    data: { type: 'object', additionalProperties: true },
  }),
  'POST /api/v1/consignments/:param/weight-policies/:param/approve': object(
    ['data'],
    {
      data: { type: 'object', additionalProperties: true },
    },
  ),
  'GET /api/v1/consignments/:param/weight-adjustments': object(['data'], {
    data: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  }),
  'POST /api/v1/consignments/:param/weight-adjustments': object(
    ['data', 'notice'],
    {
      data: { type: 'object', additionalProperties: true },
      notice: { type: 'string' },
    },
  ),
  'POST /api/v1/consignments/:param/weight-adjustments/:param/approve': object(
    ['data', 'notice'],
    {
      data: { type: 'object', additionalProperties: true },
      notice: { type: 'string' },
    },
  ),
  'POST /api/v1/consignments/:param/weight-adjustments/:param/dispute': object(
    ['data'],
    {
      data: { type: 'object', additionalProperties: true },
    },
  ),
  'GET /api/v1/consignments/:param/review-eligibility': object(['data'], {
    data: object(['consignmentId', 'reviewerBusinessId', 'targets'], {
      consignmentId: uuid,
      reviewerBusinessId: uuid,
      targets: {
        type: 'array',
        items: object(
          [
            'businessId',
            'businessName',
            'alreadyReviewed',
            'existingReview',
            'canEdit',
          ],
          {
            businessId: uuid,
            businessName: { type: 'string' },
            alreadyReviewed: { type: 'boolean' },
            existingReview: { anyOf: [reviewResponse, { type: 'null' }] },
            canEdit: { type: 'boolean' },
          },
        ),
      },
    }),
  }),
  'POST /api/v1/reviews': object(['data', 'replayed'], {
    data: reviewResponse,
    replayed: { type: 'boolean' },
  }),
  'PATCH /api/v1/reviews/:param': object(['data'], { data: reviewResponse }),
  'PATCH /api/v1/reviews/:param/moderation': object(['data'], {
    data: reviewResponse,
  }),
  'GET /api/v1/reviews/:param/revisions': object(['data'], {
    data: { type: 'array', items: reviewRevisionResponse },
  }),
  'GET /api/v1/businesses/:param/reviews': object(
    ['data', 'offset', 'limit', 'metrics'],
    {
      data: { type: 'array', items: reviewResponse },
      offset: { type: 'integer', minimum: 0 },
      limit: { type: 'integer', minimum: 1 },
      metrics: object(
        [
          'sampleCount',
          'overallMean',
          'communicationMean',
          'timelinessMean',
          'status',
          'notice',
        ],
        {
          sampleCount: { type: 'integer', minimum: 0 },
          overallMean: { type: ['string', 'null'] },
          communicationMean: { type: ['string', 'null'] },
          timelinessMean: { type: ['string', 'null'] },
          status: {
            type: 'string',
            enum: ['NO_RATINGS', 'LIMITED_SAMPLE', 'OBSERVED'],
          },
          notice: { type: 'string' },
        },
      ),
    },
  ),
  'GET /api/v1/businesses/:param/operation-contacts/:param': object(['data'], {
    data: object(['businessId', 'kind', 'contact'], {
      businessId: uuid,
      kind: { type: 'string', enum: ['PICKUP', 'DELIVERY'] },
      contact: {
        oneOf: [
          { type: 'null' },
          object(
            ['contact_name', 'phone_e164', 'phone_verification', 'updated_at'],
            {
              contact_name: { type: 'string' },
              phone_e164: { type: ['string', 'null'] },
              phone_verification: {
                type: 'string',
                enum: ['ACCOUNT_MATCH', 'UNVERIFIED', 'MISSING'],
              },
              updated_at: dateTime,
            },
          ),
        ],
      },
    }),
  }),
  'PUT /api/v1/consignments/:param/contacts/:param': object(['data'], {
    data: object(['consignmentId', 'kind', 'contact', 'changed'], {
      consignmentId: uuid,
      kind: { type: 'string', enum: ['PICKUP', 'DELIVERY'] },
      contact: shipmentContactLocation,
      changed: { type: 'boolean' },
    }),
  }),
  'POST /api/v1/driver/trips/:param/arrival': object(['data'], {
    data: object(['tripId', 'id', 'recordedAt', 'replayed'], {
      tripId: uuid,
      id: uuid,
      recordedAt: dateTime,
      replayed: { type: 'boolean' },
    }),
  }),
  'GET /api/v1/driver/support-requests': object(['data'], {
    data: { type: 'array', items: driverSupportRequestResponse },
  }),
  'GET /api/v1/driver/support-requests/:param': object(['data'], {
    data: driverSupportRequestResponse,
  }),
  'POST /api/v1/driver/support-requests': object(['data', 'replayed'], {
    data: driverSupportRequestResponse,
    replayed: { type: 'boolean' },
  }),
  'POST /api/auth/email-otp/send-verification-otp': object(['success'], {
    success: { type: 'boolean', const: true },
  }),
  'POST /api/auth/sign-in/email-otp': object(['token', 'user'], {
    token: {
      type: 'string',
      description: 'Better Auth session token; keep private',
    },
    user: {
      type: 'object',
      required: ['id', 'email'],
      properties: {
        id: { type: 'string' },
        email,
        name: { type: 'string' },
        emailVerified: { type: 'boolean' },
        image: nullableString,
        createdAt: dateTime,
        updatedAt: dateTime,
      },
      additionalProperties: true,
    },
  }),
  'GET /api/auth/get-session': {
    type: ['object', 'null'],
    required: ['session', 'user'],
    properties: {
      session: {
        type: 'object',
        required: ['id', 'userId', 'expiresAt'],
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          expiresAt: dateTime,
        },
        additionalProperties: true,
      },
      user: {
        type: 'object',
        required: ['id', 'email'],
        properties: {
          id: { type: 'string' },
          email,
        },
        additionalProperties: true,
      },
    },
    additionalProperties: false,
  },
  'POST /api/auth/sign-out': {
    type: 'object',
    required: ['success'],
    properties: {
      success: { type: 'boolean' },
      url: { type: 'string' },
      redirect: { type: 'boolean' },
    },
    additionalProperties: true,
  },
  'GET /health': object(['status'], {
    status: { type: 'string', const: 'ok' },
  }),
  'GET /ready': object(['status'], {
    status: { type: 'string', enum: ['ready', 'unavailable'] },
  }),
  'GET /openapi.json': {
    type: 'object',
    required: ['openapi', 'paths'],
    properties: {
      openapi: { type: 'string' },
      paths: { type: 'object', additionalProperties: true },
    },
    additionalProperties: true,
  },
  'GET /internal/worker/tick': object(['data'], {
    data: object(
      [
        'outbox',
        'integrations',
        'push',
        'locationsPurged',
        'marketRefreshes',
        'imagesExpired',
        'imagesCleaned',
        'derivativesCleaned',
      ],
      {
        outbox: { type: 'integer', minimum: 0 },
        integrations: { type: 'integer', minimum: 0 },
        push: { type: 'integer', minimum: 0 },
        locationsPurged: { type: 'integer', minimum: 0 },
        marketRefreshes: { type: 'integer', minimum: 0, maximum: 1 },
        imagesExpired: { type: 'integer', minimum: 0 },
        imagesCleaned: { type: 'integer', minimum: 0 },
        derivativesCleaned: { type: 'integer', minimum: 0 },
      },
    ),
  }),
  'POST /internal/qstash/worker/tick': object(['data'], {
    data: object(
      [
        'outbox',
        'integrations',
        'push',
        'locationsPurged',
        'marketRefreshes',
        'imagesExpired',
        'imagesCleaned',
        'derivativesCleaned',
      ],
      {
        outbox: { type: 'integer', minimum: 0 },
        integrations: { type: 'integer', minimum: 0 },
        push: { type: 'integer', minimum: 0 },
        locationsPurged: { type: 'integer', minimum: 0 },
        marketRefreshes: { type: 'integer', minimum: 0, maximum: 1 },
        imagesExpired: { type: 'integer', minimum: 0 },
        imagesCleaned: { type: 'integer', minimum: 0 },
        derivativesCleaned: { type: 'integer', minimum: 0 },
      },
    ),
  }),
  'GET /internal/status': object(['data'], {
    data: object(['status', 'alerts', 'counts', 'databaseLatencyMs'], {
      status: { type: 'string', enum: ['ok', 'degraded'] },
      alerts: { type: 'array', items: { type: 'string' } },
      counts: {
        type: 'object',
        additionalProperties: { type: 'integer', minimum: 0 },
      },
      databaseLatencyMs: { type: 'integer', minimum: 0 },
    }),
  }),
  'GET /api/v1/reference/pins/:param': object(
    ['data', 'source', 'sourceDate', 'status', 'addressVerified', 'notice'],
    {
      data: {
        type: 'array',
        items: object(
          ['pin_code', 'office_name', 'district', 'state', 'source_date'],
          {
            pin_code: { type: 'string', pattern: '^[0-9]{6}$' },
            office_name: { type: 'string' },
            district: { type: 'string' },
            state: { type: 'string' },
            office_type: nullableString,
            delivery_status: nullableString,
            source_date: { type: 'string', format: 'date' },
          },
        ),
      },
      source: {
        type: ['string', 'null'],
        enum: ['INDIA_POST_DIRECTORY', null],
      },
      sourceDate: { type: ['string', 'null'], format: 'date' },
      status: {
        type: 'string',
        enum: ['AVAILABLE', 'NO_MATCH', 'UNAVAILABLE'],
      },
      addressVerified: { type: 'boolean', const: false },
      notice: { type: 'string' },
    },
  ),
  'GET /api/v1/reference/geocode': object(['data', 'status'], {
    data: {
      type: 'array',
      items: object(
        [
          'label',
          'latitude',
          'longitude',
          'confidence',
          'source',
          'addressVerified',
        ],
        {
          label: { type: 'string' },
          city: { type: 'string', minLength: 2, maxLength: 100 },
          latitude: { type: 'number' },
          longitude: { type: 'number' },
          confidence: { type: ['number', 'null'] },
          source: { type: 'string', enum: ['ORS_PELIAS', 'GEOAPIFY'] },
          addressVerified: { type: 'boolean', const: false },
        },
      ),
    },
    status: { type: 'string', enum: ['AVAILABLE', 'UNAVAILABLE'] },
    notice: { type: 'string' },
  }),
  'GET /api/v1/reference/reverse-geocode': object(
    ['selectedPin', 'data', 'status', 'notice'],
    {
      selectedPin: object(['latitude', 'longitude'], {
        latitude: { type: 'number', minimum: 5, maximum: 39 },
        longitude: { type: 'number', minimum: 67, maximum: 99 },
      }),
      data: {
        type: 'array',
        items: object(
          [
            'label',
            'latitude',
            'longitude',
            'confidence',
            'source',
            'addressVerified',
          ],
          {
            label: { type: 'string' },
            city: { type: 'string', minLength: 2, maxLength: 100 },
            latitude: { type: 'number' },
            longitude: { type: 'number' },
            confidence: { type: ['number', 'null'] },
            source: { type: 'string', enum: ['ORS_PELIAS', 'GEOAPIFY'] },
            addressVerified: { type: 'boolean', const: false },
          },
        ),
      },
      status: { type: 'string', enum: ['AVAILABLE', 'UNAVAILABLE'] },
      notice: { type: 'string' },
    },
  ),
  'GET /api/v1/reference/market-prices': object(
    [
      'data',
      'source',
      'sourceMode',
      'fetchedAt',
      'status',
      'offset',
      'limit',
      'hasMore',
    ],
    {
      data: {
        type: 'array',
        items: object(
          [
            'state',
            'district',
            'market',
            'commodity',
            'variety',
            'arrivalDate',
            'minPriceInrPerQuintal',
            'maxPriceInrPerQuintal',
            'modalPriceInrPerQuintal',
            'source',
            'fetchedAt',
            'unit',
            'freshness',
          ],
          {
            state: { type: 'string' },
            district: { type: 'string' },
            market: { type: 'string' },
            commodity: { type: 'string' },
            variety: { type: 'string' },
            arrivalDate: { type: 'string' },
            minPriceInrPerQuintal: { type: 'number' },
            maxPriceInrPerQuintal: { type: 'number' },
            modalPriceInrPerQuintal: { type: 'number' },
            source: { type: 'string', const: 'AGMARKNET_DATA_GOV_IN' },
            fetchedAt: dateTime,
            unit: { type: 'string', const: 'INR_PER_QUINTAL' },
            freshness: {
              type: 'string',
              enum: ['CURRENT', 'STALE', 'UNKNOWN'],
            },
          },
        ),
      },
      source: { type: 'string', const: 'AGMARKNET_DATA_GOV_IN' },
      sourceMode: {
        type: 'string',
        enum: ['LIVE', 'CACHE', 'SNAPSHOT', 'UNAVAILABLE'],
      },
      fetchedAt: { type: ['string', 'null'], format: 'date-time' },
      offset: { type: 'integer', minimum: 0 },
      limit: { type: 'integer', minimum: 1, maximum: 99 },
      hasMore: { type: 'boolean' },
      status: {
        type: 'string',
        enum: ['AVAILABLE', 'STALE', 'NO_DATA', 'UNAVAILABLE'],
      },
      notice: { type: 'string' },
    },
  ),
  'GET /api/v1/reference/units': object(['data'], {
    data: {
      type: 'array',
      items: object(['code', 'dimension', 'to_base_factor'], {
        code: { type: 'string' },
        dimension: { type: 'string', enum: ['MASS', 'VOLUME', 'COUNT'] },
        to_base_factor: {
          type: 'string',
          description: 'PostgreSQL numeric conversion factor',
        },
      }),
    },
  }),
  'GET /api/v1/reference/commodity-categories': object(['data'], {
    data: { type: 'array', items: referenceIdentity },
  }),
  'GET /api/v1/reference/vehicle-categories': object(['data'], {
    data: { type: 'array', items: referenceIdentity },
  }),
  'GET /api/v1/reference/packaging': object(['data'], {
    data: {
      type: 'array',
      items: object(
        ['id', 'code', 'name', 'weight_kg', 'volume_m3', 'source'],
        {
          id: uuid,
          code: { type: 'string' },
          name: { type: 'string' },
          weight_kg: { type: ['string', 'null'] },
          volume_m3: { type: ['string', 'null'] },
          source: { type: 'string', enum: ['UNVERIFIED', 'REVIEWED', 'DEMO'] },
        },
      ),
    },
  }),
  'GET /api/v1/reference/commodities': object(['data'], {
    data: {
      type: 'array',
      items: object(
        [
          'id',
          'code',
          'name',
          'category_id',
          'category_code',
          'category_name',
          'specification_schema',
        ],
        {
          id: uuid,
          code: { type: 'string' },
          name: { type: 'string' },
          category_id: uuid,
          category_code: { type: 'string' },
          category_name: { type: 'string' },
          specification_schema: { type: 'object', additionalProperties: true },
          subcategory_name: nullableString,
          item_kind: nullableString,
        },
      ),
    },
  }),
  'GET /api/v1/reference/vehicle-models': object(['data'], {
    data: {
      type: 'array',
      items: object(
        [
          'id',
          'manufacturer',
          'model_name',
          'catalog_row',
          'body_label',
          'indicative_payload_text',
          'weight_class_text',
          'typical_use',
          'body_type_options',
          'fuel_options',
          'payload_kg',
          'volume_m3',
          'source',
          'category_code',
          'category_name',
        ],
        {
          id: uuid,
          manufacturer: { type: 'string' },
          model_name: { type: 'string' },
          catalog_row: { type: ['integer', 'null'] },
          body_label: nullableString,
          indicative_payload_text: nullableString,
          weight_class_text: nullableString,
          typical_use: nullableString,
          body_type_options: { type: 'array', items: { type: 'string' } },
          fuel_options: { type: 'array', items: { type: 'string' } },
          payload_kg: { type: ['string', 'null'] },
          volume_m3: { type: ['string', 'null'] },
          source: { type: 'string', enum: ['UNVERIFIED', 'REVIEWED', 'DEMO'] },
          category_code: { type: 'string' },
          category_name: { type: 'string' },
        },
      ),
    },
  }),
  'GET /api/v1/lots': object(['data', 'page', 'hasMore'], {
    data: { type: 'array', items: lotResponse },
    page: { type: 'integer', minimum: 1 },
    hasMore: { type: 'boolean' },
  }),
  'GET /api/v1/lots/mine': object(['data'], {
    data: { type: 'array', items: lotResponse },
  }),
  'GET /api/v1/lots/:param': object(['data'], { data: lotResponse }),
  'POST /api/v1/lots': object(['data'], { data: lotResponse }),
  'PATCH /api/v1/lots/:param': object(['data'], { data: lotResponse }),
  'GET /api/v1/price-change-quota': object(['data'], {
    data: object(['istDay', 'used', 'remaining', 'limit'], {
      istDay: { type: 'string', format: 'date' },
      used: { type: 'integer', minimum: 0 },
      remaining: { type: 'integer', minimum: 0 },
      limit: { type: 'integer', const: 2 },
    }),
  }),
  'GET /api/v1/lots/:param/prices': object(['data'], {
    data: {
      type: 'array',
      items: object(
        ['id', 'version', 'price_minor', 'changed_by', 'created_at'],
        {
          id: uuid,
          version: { type: 'integer' },
          price_minor: moneyResponse,
          changed_by: { type: 'string' },
          created_at: dateTime,
        },
      ),
    },
  }),
  'GET /api/v1/lots/:param/stock': object(['data'], {
    data: {
      type: 'array',
      items: object(
        [
          'id',
          'event_kind',
          'delta_qty',
          'balance_qty',
          'actor_user_id',
          'order_id',
          'consignment_id',
          'occurred_at',
        ],
        {
          id: uuid,
          event_kind: { type: 'string' },
          delta_qty: { type: 'string' },
          balance_qty: { type: 'string' },
          actor_user_id: nullableString,
          order_id: { type: ['string', 'null'], format: 'uuid' },
          consignment_id: { type: ['string', 'null'], format: 'uuid' },
          occurred_at: dateTime,
        },
      ),
    },
  }),
  'GET /api/v1/cart': object(['data'], {
    data: object(['id', 'buyerBusinessId', 'items'], {
      id: uuid,
      buyerBusinessId: uuid,
      items: { type: 'array', items: cartItemResponse },
    }),
  }),
  'PUT /api/v1/cart/items/:param': object(['data'], {
    data: object(['cart_id', 'lot_id', 'quantity', 'added_at'], {
      cart_id: uuid,
      lot_id: uuid,
      quantity: { type: 'string' },
      added_at: dateTime,
    }),
  }),
  'POST /api/v1/cart/reorder/:param': object(['data'], {
    data: object(['cartId', 'addedLotIds'], {
      cartId: uuid,
      addedLotIds: { type: 'array', items: uuid },
    }),
  }),
  'DELETE /api/v1/cart/items/:param': object(['data'], {
    data: object(['removedLotId'], {
      removedLotId: uuid,
    }),
  }),
  'POST /api/v1/businesses': object(['data'], { data: businessResponse }),
  'GET /api/v1/businesses/:param': object(['data'], { data: businessResponse }),
  'POST /api/v1/businesses/:param/self-dispatch-settings': object(['data'], {
    data: object(['businessId', 'enabled'], {
      businessId: uuid,
      enabled: { type: 'boolean' },
    }),
  }),
  'GET /api/v1/verification-mode': object(['data'], {
    data: object(['mode', 'notice'], {
      mode: { type: 'string', enum: ['SIMULATED', 'STRICT'] },
      notice: nullableString,
    }),
  }),
  'PATCH /api/v1/me/language': object(['data'], {
    data: object(['language'], {
      language: { type: 'string', enum: ['en', 'hi', 'kn'] },
    }),
  }),
  'PATCH /api/v1/me/profile': object(['data'], {
    data: object(['display_name', 'status', 'created_at'], {
      display_name: { type: 'string' },
      status: { type: 'string' },
      created_at: dateTime,
    }),
  }),
  'POST /api/v1/driver/kyc-upload-intents': object(['data'], {
    data: object(
      [
        'assetId',
        'documentType',
        'signedUrl',
        'token',
        'storagePath',
        'bucket',
        'simulated',
      ],
      {
        assetId: uuid,
        documentType: {
          type: 'string',
          enum: ['AADHAAR_FRONT', 'AADHAAR_BACK', 'DRIVING_LICENSE'],
        },
        signedUrl: { type: 'string', format: 'uri' },
        token: { type: 'string' },
        storagePath: { type: 'string' },
        bucket: { type: 'string' },
        simulated: { type: 'boolean', const: true },
      },
    ),
  }),
  'POST /api/v1/driver/kyc-documents/:param/complete': object(['data'], {
    data: object(
      [
        'assetId',
        'documentType',
        'status',
        'verifiedAt',
        'identityVerified',
        'simulated',
      ],
      {
        assetId: uuid,
        documentType: { type: 'string' },
        status: { type: 'string', const: 'READY' },
        verifiedAt: dateTime,
        identityVerified: { type: 'boolean', const: false },
        simulated: { type: 'boolean', const: true },
      },
    ),
  }),
  'GET /api/v1/driver/kyc-documents': object(['data'], {
    data: {
      type: 'array',
      items: object(
        [
          'id',
          'document_type',
          'mime_type',
          'status',
          'verified_at',
          'submitted_at',
          'created_at',
        ],
        {
          id: uuid,
          document_type: { type: 'string' },
          mime_type: mimeType,
          status: { type: 'string' },
          verified_at: { type: ['string', 'null'], format: 'date-time' },
          submitted_at: { type: ['string', 'null'], format: 'date-time' },
          created_at: dateTime,
        },
      ),
    },
  }),
  'GET /api/v1/drivers/:param/kyc-documents': object(['data'], {
    data: object(
      ['driverId', 'kycStatus', 'submittedAt', 'simulated', 'documents'],
      {
        driverId: uuid,
        kycStatus: { type: 'string' },
        submittedAt: { type: ['string', 'null'], format: 'date-time' },
        simulated: { type: 'boolean', const: true },
        documents: {
          type: 'array',
          items: object(
            [
              'assetId',
              'documentType',
              'mimeType',
              'status',
              'submittedAt',
              'createdAt',
              'signedReadUrl',
              'expiresInSeconds',
            ],
            {
              assetId: uuid,
              documentType: { type: 'string' },
              mimeType,
              status: { type: 'string' },
              submittedAt: dateTime,
              createdAt: dateTime,
              signedReadUrl: { type: 'string', format: 'uri' },
              expiresInSeconds: { type: 'integer', const: 300 },
            },
          ),
        },
      },
    ),
  }),
  'POST /api/v1/driver/submit-kyc': object(['data'], {
    data: object(
      ['driverId', 'kycStatus', 'submittedAt', 'simulated', 'notice'],
      {
        driverId: uuid,
        kycStatus: { type: 'string', const: 'SUBMITTED' },
        submittedAt: dateTime,
        simulated: { type: 'boolean', const: true },
        notice: { type: 'string' },
      },
    ),
  }),
  'POST /api/v1/driver/demo-kyc-approve': object(['data'], {
    data: object(
      [
        'driverId',
        'kycStatus',
        'submittedAt',
        'demo',
        'identityVerified',
        'approvalMode',
        'message',
      ],
      {
        driverId: uuid,
        kycStatus: { type: 'string', const: 'DEMO' },
        submittedAt: dateTime,
        demo: { type: 'boolean', const: true },
        identityVerified: { type: 'boolean', const: false },
        approvalMode: { type: 'string', const: 'DRIVER_SELF_SIMULATED' },
        message: { type: 'string' },
      },
    ),
  }),
  'POST /api/v1/driver/trips/:param/media-upload-intents': object(['data'], {
    data: object(['mediaAssetId', 'path', 'signedUrl', 'token', 'bucket'], {
      mediaAssetId: uuid,
      path: { type: 'string' },
      signedUrl: { type: 'string', format: 'uri' },
      token: { type: 'string' },
      bucket: { type: 'string' },
    }),
  }),
  'POST /api/v1/driver/media/:param/complete': object(['data'], {
    data: object(['id', 'trip_id', 'status', 'verified_at'], {
      id: uuid,
      trip_id: uuid,
      status: { type: 'string', const: 'READY' },
      verified_at: dateTime,
    }),
  }),
  'GET /api/v1/media/:param/download-url': object(['data'], {
    data: object(['signedUrl', 'expiresInSeconds'], {
      signedUrl: { type: 'string', format: 'uri' },
      expiresInSeconds: { type: 'integer', const: 60 },
    }),
  }),
  'GET /api/v1/driver/trips/:param/pickup-readiness': object(['data'], {
    data: object(
      ['tripId', 'tripStatus', 'canRecordArrival', 'canDepart', 'consignments'],
      {
        tripId: uuid,
        tripStatus: { type: 'string' },
        canRecordArrival: { type: 'boolean' },
        canDepart: { type: 'boolean' },
        consignments: {
          type: 'array',
          items: object(
            [
              'consignmentId',
              'consignmentStatus',
              'orderStatus',
              'cargoReady',
              'freightAccepted',
              'quoteState',
              'challengeState',
              'blockers',
              'canIssueCode',
              'canVerifyCode',
              'canLoad',
              'codeVerified',
            ],
            {
              consignmentId: uuid,
              consignmentStatus: { type: 'string' },
              orderStatus: { type: 'string' },
              cargoReady: { type: 'boolean' },
              freightAccepted: { type: 'boolean' },
              quoteState: {
                type: 'string',
                enum: ['ACCEPTED', 'AWAITING_FLEET', 'AWAITING_BUYER'],
              },
              challengeState: {
                type: 'string',
                enum: [
                  'NONE',
                  'ACTIVE',
                  'EXPIRED',
                  'LOCKED',
                  'REVOKED',
                  'VERIFIED',
                  'VERIFIED_OTHER_DRIVER',
                ],
              },
              blockers: {
                type: 'array',
                items: object(['code', 'responsibleRole', 'action'], {
                  code: { type: 'string' },
                  responsibleRole: {
                    type: 'string',
                    enum: ['BUYER', 'SELLER', 'DRIVER', 'FLEET'],
                  },
                  action: { type: 'string' },
                }),
              },
              canIssueCode: { type: 'boolean' },
              canVerifyCode: { type: 'boolean' },
              canLoad: { type: 'boolean' },
              codeVerified: { type: 'boolean' },
            },
          ),
        },
      },
    ),
  }),
  'POST /api/v1/driver/trips/:param/location/batch': object(['data'], {
    data: object(['acceptedCount', 'insertedCount', 'replayedCount'], {
      acceptedCount: { type: 'integer', minimum: 1, maximum: 50 },
      insertedCount: { type: 'integer', minimum: 0, maximum: 50 },
      replayedCount: { type: 'integer', minimum: 0, maximum: 50 },
    }),
  }),
  'POST /api/v1/subscriptions/demo': object(['data'], {
    data: object(['subscription', 'payment', 'notice'], {
      subscription: subscriptionResponse,
      payment: subscriptionTransaction,
      notice: { type: 'string' },
    }),
  }),
  'GET /api/v1/subscriptions': object(['data'], {
    data: object(
      [
        'businessId',
        'status',
        'hasActiveSubscription',
        'activeDriversCount',
        'maxDriversCount',
      ],
      {
        id: uuid,
        businessId: uuid,
        planId: { type: 'string' },
        status: { type: ['string', 'null'] },
        startsAt: dateTime,
        endsAt: dateTime,
        demo: { type: 'boolean' },
        hasActiveSubscription: { type: 'boolean' },
        activeDriversCount: { type: 'integer', minimum: 0 },
        maxDriversCount: { type: 'null' },
      },
    ),
  }),
  'GET /api/v1/subscriptions/current': object(['data'], {
    data: object(
      [
        'hasActiveSubscription',
        'planId',
        'startsAt',
        'endsAt',
        'status',
        'priceChangeQuota',
      ],
      {
        hasActiveSubscription: { type: 'boolean' },
        planId: nullableString,
        startsAt: { type: ['string', 'null'], format: 'date-time' },
        endsAt: { type: ['string', 'null'], format: 'date-time' },
        status: nullableString,
        priceChangeQuota: object(['istDay', 'used', 'remaining', 'limit'], {
          istDay: { type: 'string', format: 'date' },
          used: { type: 'integer', minimum: 0 },
          remaining: { type: 'integer', minimum: 0 },
          limit: { type: 'integer', const: 2 },
        }),
      },
    ),
  }),
  'GET /api/v1/subscriptions/transactions': object(['data'], {
    data: { type: 'array', items: subscriptionTransaction },
  }),
  'POST /api/v1/rate-cards/demo': object(['data'], {
    data: object(
      [
        'id',
        'owner_business_id',
        'version',
        'rate_minor_per_km',
        'body_multiplier_bp',
        'source',
        'effective_at',
        'created_at',
        'demo',
      ],
      {
        id: uuid,
        owner_business_id: uuid,
        version: { type: 'integer' },
        rate_minor_per_km: moneyResponse,
        body_multiplier_bp: { type: 'integer' },
        source: { type: 'string', const: 'DEMO' },
        effective_at: dateTime,
        created_at: dateTime,
        demo: { type: 'boolean', const: true },
      },
    ),
  }),
  'POST /api/v1/freight-estimates/demo': object(['data'], {
    data: freightEstimateResponse,
  }),
  'POST /api/v1/orders/:param/platform-freight': object(['data'], {
    data: { type: 'array', items: freightEstimateResponse },
  }),
  'GET /api/v1/freight-tariff': object(['data'], {
    data: { type: 'object', additionalProperties: true },
  }),
  'GET /api/v1/orders/:param/freight-estimates': object(['data'], {
    data: { type: 'array', items: freightEstimateResponse },
  }),
  'POST /api/v1/orders/:param/freight-quote-invitations': object(['data'], {
    data: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  }),
  'GET /api/v1/orders/:param/freight-quote-invitations': object(['data'], {
    data: {
      type: 'array',
      maxItems: 100,
      items: object(
        ['id', 'consignment_id', 'fleet_business_id', 'created_at'],
        {
          id: uuid,
          consignment_id: uuid,
          fleet_business_id: uuid,
          created_at: dateTime,
        },
      ),
    },
  }),
  'GET /api/v1/freight-quote-invitations': object(['data'], {
    data: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  }),
  'POST /api/v1/freight-quote-invitations/:param/quotes': object(['data'], {
    data: freightEstimateResponse,
  }),
  'POST /api/v1/freight-estimates/:param/revise/demo': object(['data'], {
    data: freightEstimateResponse,
  }),
  'GET /api/v1/vehicles': object(['data'], {
    data: { type: 'array', items: vehicleResponse },
  }),
  'POST /api/v1/vehicles': object(['data'], { data: vehicleResponse }),
  'POST /api/v1/vehicles/:param/complete-cargo-length': object(['data'], {
    data: vehicleResponse,
  }),
  'GET /api/v1/vehicles/:param': object(['data'], {
    data: withManualReadiness({
      ...vehicleResponse,
      required: [
        ...vehicleResponse.required,
        'specificationEditLocked',
        'missingLengthCompletionAvailable',
      ],
      properties: {
        ...vehicleResponse.properties,
        specificationEditLocked: { type: 'boolean' },
        missingLengthCompletionAvailable: { type: 'boolean' },
      },
    }),
  }),
  'PATCH /api/v1/vehicles/:param': object(['data'], { data: vehicleResponse }),
  'PATCH /api/v1/vehicles/:param/availability': object(['data'], {
    data: vehicleResponse,
  }),
  'DELETE /api/v1/vehicles/:param': object(['data'], {
    data: object(['id', 'public_ref', 'status', 'archived_at'], {
      id: uuid,
      public_ref: { type: 'string' },
      status: { type: 'string', const: 'SUSPENDED' },
      archived_at: dateTime,
    }),
  }),
  'POST /api/v1/vehicles/:param/demo-verification': object(['data'], {
    data: object(['id', 'verification_status', 'demo', 'official'], {
      id: uuid,
      verification_status: { type: 'string', const: 'DEMO' },
      demo: { type: 'boolean', const: true },
      official: { type: 'boolean', const: false },
    }),
  }),
  'GET /api/v1/drivers': object(['data'], {
    data: { type: 'array', items: driverResponse },
  }),
  'POST /api/v1/drivers': object(['data'], { data: driverResponse }),
  'GET /api/v1/drivers/:param': object(['data'], {
    data: withManualReadiness(driverResponse),
  }),
  'PATCH /api/v1/drivers/:param': object(['data'], { data: driverResponse }),
  'DELETE /api/v1/drivers/:param': object(['data'], {
    data: object(['id', 'public_ref', 'status', 'archived_at'], {
      id: uuid,
      public_ref: { type: 'string' },
      status: { type: 'string', const: 'DEACTIVATED' },
      archived_at: dateTime,
    }),
  }),
  'PATCH /api/v1/drivers/:param/email': object(['data'], {
    data: object(['id', 'email'], {
      id: uuid,
      email,
    }),
  }),
  'PATCH /api/v1/drivers/:param/standing-vehicle': object(['data'], {
    data: object(
      ['id', 'assigned_vehicle_id', 'duty_status', 'duty_status_updated_at'],
      {
        id: uuid,
        assigned_vehicle_id: { type: ['string', 'null'], format: 'uuid' },
        duty_status: { type: 'string' },
        duty_status_updated_at: dateTime,
      },
    ),
  }),
  'POST /api/v1/drivers/:param/demo-kyc': object(['data'], {
    data: object(['id', 'kyc_status', 'demo'], {
      id: uuid,
      kyc_status: { type: 'string', const: 'DEMO' },
      demo: { type: 'boolean', const: true },
    }),
  }),
  'POST /api/v1/drivers/:param/activation-code': object(['data'], {
    data: object(['code', 'expiresInHours'], {
      code: { type: 'string', pattern: '^[A-F0-9]{32}$' },
      expiresInHours: { type: 'integer', const: 24 },
    }),
  }),
  'POST /api/v1/driver/activation-challenge': object(['data'], {
    data: object(['canRequestOtp', 'expiresInMinutes'], {
      canRequestOtp: { type: 'boolean', const: true },
      expiresInMinutes: { type: 'integer', const: 10 },
    }),
  }),
  'POST /api/v1/driver/activate': object(['data'], {
    data: object(['id', 'public_ref', 'full_name', 'status', 'kyc_status'], {
      id: uuid,
      public_ref: { type: 'string' },
      full_name: { type: 'string' },
      status: { type: 'string', const: 'ACTIVE' },
      kyc_status: { type: 'string' },
    }),
  }),
  'POST /api/v1/driver/session': object(['data'], {
    data: object(['driverId', 'kycStatus'], {
      driverId: uuid,
      kycStatus: { type: 'string' },
    }),
  }),
  'GET /api/v1/fleet/corridors': object(['data'], {
    data: { type: 'array', items: corridorResponse },
  }),
  'POST /api/v1/fleet/corridors': object(['data'], { data: corridorResponse }),
  'PATCH /api/v1/fleet/corridors/:param': object(['data'], {
    data: corridorResponse,
  }),
  'GET /api/v1/fleet/corridors/:param/road-route': object(['data'], {
    data: object(['status', 'corridorId', 'corridorVersion'], {
      status: { type: 'string', enum: ['AVAILABLE', 'UNAVAILABLE'] },
      corridorId: uuid,
      corridorVersion: { type: 'integer', minimum: 1 },
      reason: { type: 'string' },
      distanceM: { type: 'integer', minimum: 0 },
      durationSeconds: { type: 'number', exclusiveMinimum: 0 },
      provider: { type: 'string', enum: ['GEOAPIFY', 'OPENROUTESERVICE'] },
      profile: { type: 'string', enum: ['drive', 'driving-car'] },
      observedAt: dateTime,
      truckSafe: { type: 'boolean', const: false },
      geometry: { type: 'object', additionalProperties: true },
      notice: { type: 'string' },
    }),
  }),
  'POST /api/v1/transport-requests/:param/reject': object(['data'], {
    data: transportRequestResponse,
  }),
  'GET /api/v1/assignments': object(['data'], {
    data: { type: 'array', items: assignmentResponse },
  }),
  'GET /api/v1/assignments/:param': object(['data'], {
    data: assignmentResponse,
  }),
  'GET /api/v1/trips': object(['data'], {
    data: { type: 'array', items: tripResponse },
  }),
  'GET /api/v1/driver/trips': object(['data'], {
    data: { type: 'array', items: tripResponse },
  }),
  'POST /api/v1/trips': object(['data'], { data: tripResponse }),
  'GET /api/v1/trips/:param': object(['data'], {
    data: {
      oneOf: [
        {
          ...tripResponse,
          required: [
            ...tripResponse.required,
            'consignments',
            'stops',
            'legs',
            'assignments',
            'events',
          ],
          properties: {
            ...tripResponse.properties,
            consignments: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true,
                required: [
                  'id',
                  'public_ref',
                  'order_id',
                  'seller_business_id',
                  'status',
                ],
                properties: {
                  id: uuid,
                  public_ref: { type: 'string' },
                  order_id: uuid,
                  seller_business_id: uuid,
                  status: { type: 'string' },
                  delivery_receipt_verified_at: {
                    type: ['string', 'null'],
                    format: 'date-time',
                  },
                  origin: shipmentContactLocation,
                  destination: shipmentContactLocation,
                },
              },
            },
            stops: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true,
                required: ['id', 'trip_id', 'sequence', 'kind', 'address'],
                properties: {
                  id: uuid,
                  trip_id: uuid,
                  sequence: { type: 'integer' },
                  kind: { type: 'string' },
                  address: { type: 'object', additionalProperties: true },
                  contactCandidates: {
                    type: 'array',
                    items: object(['consignmentId', 'contact'], {
                      consignmentId: uuid,
                      contact: shipmentContactLocation,
                    }),
                  },
                },
              },
            },
            legs: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true,
                required: ['id', 'trip_id', 'sequence', 'allocations'],
                properties: {
                  id: uuid,
                  trip_id: uuid,
                  sequence: { type: 'integer' },
                  allocations: {
                    type: 'array',
                    items: object(['consignmentId', 'allocatedMinor'], {
                      consignmentId: uuid,
                      allocatedMinor: moneyResponse,
                    }),
                  },
                },
              },
            },
            assignments: { type: 'array', items: assignmentResponse },
            events: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true,
                required: ['id', 'trip_id', 'kind', 'created_at'],
                properties: {
                  id: uuid,
                  trip_id: uuid,
                  kind: { type: 'string' },
                  created_at: dateTime,
                },
              },
            },
          },
        },
        object(
          [
            'id',
            'publicRef',
            'status',
            'plannedStartAt',
            'plannedEndAt',
            'consignments',
          ],
          {
            id: uuid,
            publicRef: { type: 'string' },
            status: { type: 'string' },
            plannedStartAt: dateTime,
            plannedEndAt: dateTime,
            consignments: {
              type: 'array',
              items: object(['id', 'public_ref', 'status', 'order_id'], {
                id: uuid,
                public_ref: { type: 'string' },
                status: { type: 'string' },
                order_id: uuid,
              }),
            },
          },
        ),
      ],
    },
  }),
  'POST /api/v1/trips/:param/consignments': object(['data'], {
    data: object(['tripId', 'consignmentId'], {
      tripId: uuid,
      consignmentId: uuid,
    }),
  }),
  'POST /api/v1/trips/:param/assign': object(['data'], {
    data: assignmentResponse,
  }),
  'POST /api/v1/trips/:param/reassign': object(['data'], {
    data: object(['assignment', 'replacedAssignmentId', 'trip'], {
      assignment: assignmentResponse,
      replacedAssignmentId: uuid,
      trip: tripResponse,
    }),
  }),
  'GET /api/v1/driver/assignments': object(['data'], {
    data: { type: 'array', items: assignmentResponse },
  }),
  'POST /api/v1/driver/assignments/:param/acknowledge': object(['data'], {
    data: assignmentResponse,
  }),
  'POST /api/v1/assignments/:param/cancel': object(['data'], {
    data: assignmentResponse,
  }),
  'POST /api/v1/rfqs': object(['data'], { data: rfqResponse }),
  'GET /api/v1/rfqs/open': object(['data'], {
    data: { type: 'array', items: rfqResponse },
  }),
  'GET /api/v1/rfqs/mine': object(['data'], {
    data: { type: 'array', items: rfqResponse },
  }),
  'GET /api/v1/rfqs/:param': object(['data'], {
    data: {
      ...rfqResponse,
      required: [...rfqResponse.required, 'items'],
      properties: {
        ...rfqResponse.properties,
        items: { type: 'array', items: rfqItemResponse },
      },
    },
  }),
  'POST /api/v1/rfqs/:param/bids': object(['data'], { data: rfqBidResponse }),
  'GET /api/v1/rfqs/:param/bids': object(['data'], {
    data: {
      type: 'array',
      items: {
        ...rfqBidResponse,
        required: [...rfqBidResponse.required, 'items'],
        properties: {
          ...rfqBidResponse.properties,
          items: { type: 'array', items: rfqBidItemResponse },
        },
      },
    },
  }),
  'POST /api/v1/rfqs/:param/bids/:param/withdraw': object(['data'], {
    data: rfqBidResponse,
  }),
  'POST /api/v1/rfqs/:param/award': object(['data'], { data: rfqResponse }),
  'POST /api/v1/rfqs/:param/close': object(['data'], { data: rfqResponse }),
  'POST /api/v1/rfqs/:param/cancel': object(['data'], { data: rfqResponse }),
  'POST /api/v1/rfqs/:param/convert-to-order': object(['data'], {
    data: {
      ...orderResponse,
      properties: {
        ...orderResponse.properties,
        conversionReused: { type: 'boolean' },
      },
    },
  }),
  'POST /api/v1/offers/:param/convert-to-order': object(['data'], {
    data: {
      ...orderResponse,
      properties: {
        ...orderResponse.properties,
        conversionReused: { type: 'boolean' },
      },
    },
  }),
  'GET /api/v1/orders/negotiated-checkout': object(['data'], {
    data: {
      ...object(['orderId', 'orderRef', 'status'], {
        orderId: uuid,
        orderRef: { type: 'string' },
        status: { type: 'string' },
      }),
      type: ['object', 'null'],
    },
  }),
  'POST /api/v1/orders': object(['data'], { data: orderResponse }),
  'POST /api/v1/orders/:param/accept-freight': object(['data'], {
    data: orderResponse,
  }),
  'POST /api/v1/orders/:param/cancel': object(['data', 'notice'], {
    data: object(['order', 'cancelledConsignmentIds'], {
      order: orderResponse,
      cancelledConsignmentIds: { type: 'array', items: uuid },
    }),
    notice: { type: 'string' },
  }),
  'GET /api/v1/orders/:param/tracking': object(['data'], {
    data: object(
      [
        'orderId',
        'orderStatus',
        'consignments',
        'pollAfterSeconds',
        'locationPrecision',
        'locationAvailableOnlyDuringTrip',
      ],
      {
        orderId: uuid,
        orderStatus: { type: 'string' },
        consignments: {
          type: 'array',
          items: object(
            [
              'consignmentId',
              'status',
              'tripId',
              'tripStatus',
              'tripResolution',
              'location',
            ],
            {
              consignmentId: uuid,
              status: { type: 'string' },
              tripId: { type: ['string', 'null'], format: 'uuid' },
              tripStatus: nullableString,
              tripResolution: tripResolutionResponse,
              location: {
                type: ['object', 'null'],
                additionalProperties: false,
                required: [
                  'latitude',
                  'longitude',
                  'capturedAt',
                  'stale',
                  'precision',
                ],
                properties: {
                  latitude: { type: 'number' },
                  longitude: { type: 'number' },
                  capturedAt: dateTime,
                  stale: { type: 'boolean' },
                  precision: { type: 'string', const: 'APPROXIMATE' },
                },
              },
            },
          ),
        },
        pollAfterSeconds: { type: 'integer', const: 30 },
        locationPrecision: { type: 'string', const: 'APPROXIMATE' },
        locationAvailableOnlyDuringTrip: { type: 'boolean', const: true },
      },
    ),
  }),
  'POST /api/v1/action-confirmations': object(['data'], {
    data: object(
      [
        'confirmationId',
        'expiresInSeconds',
        'action',
        'resourceId',
        'resourceVersion',
      ],
      {
        confirmationId: uuid,
        expiresInSeconds: { type: 'integer', const: 300 },
        action: { type: 'string', enum: ['ACCEPT_OFFER', 'CONFIRM_DELIVERY'] },
        resourceId: uuid,
        resourceVersion: { type: 'integer', minimum: 1 },
      },
    ),
  }),
  'POST /api/v1/action-confirmations/:param/verify': object(['data'], {
    data: object(['verified'], { verified: { type: 'boolean', const: true } }),
  }),
  'GET /api/v1/trips/:param/change-approvals': object(['data'], {
    data: { type: 'array', items: tripChangeApprovalResponse },
  }),
  'POST /api/v1/trips/:param/change-approvals/:param/approve': object(
    ['data'],
    {
      data: tripChangeApprovalResponse,
    },
  ),
  'POST /api/v1/trips/:param/change-approvals/:param/reject': object(['data'], {
    data: tripChangeApprovalResponse,
  }),
  'POST /api/v1/consignments/:param/ready': object(['data'], {
    data: consignmentRow,
  }),
  'POST /api/v1/consignments/:param/pickup-code': object(['data'], {
    data: object(
      [
        'challengeId',
        'tripId',
        'code',
        'expiresInSeconds',
        'issuedAt',
        'expiresAt',
        'reissueAt',
        'serverNow',
      ],
      {
        issuedAt: dateTime,
        expiresAt: dateTime,
        reissueAt: dateTime,
        serverNow: dateTime,
        challengeId: uuid,
        tripId: uuid,
        code: { type: 'string', pattern: '^[0-9]{6}$' },
        expiresInSeconds: { type: 'integer', const: 300 },
      },
    ),
  }),
  'POST /api/v1/driver/trips/:param/consignments/:param/verify-pickup-otp':
    object(['data'], {
      data: object(['tripId', 'consignmentId', 'codeVerified'], {
        tripId: uuid,
        consignmentId: uuid,
        codeVerified: { type: 'boolean', const: true },
      }),
    }),
  'POST /api/v1/consignments/:param/cancel': object(['data'], {
    data: object(
      [
        'consignment',
        'order',
        'paidAdvanceMinor',
        'adjustments',
        'refundRecorded',
      ],
      {
        consignment: consignmentRow,
        order: orderResponse,
        paidAdvanceMinor: moneyResponse,
        adjustments: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: true,
            required: ['id', 'order_id', 'adjustment_type', 'amount_minor'],
            properties: {
              id: uuid,
              order_id: uuid,
              adjustment_type: { type: 'string' },
              amount_minor: moneyResponse,
            },
          },
        },
        refundRecorded: { type: 'boolean' },
      },
    ),
    notice: { type: 'string' },
  }),
  'POST /api/v1/consignments/:param/self-dispatch': object(['data', 'notice'], {
    data: sellerDispatchResponse,
    notice: { type: 'string' },
  }),
  'POST /api/v1/consignments/:param/self-dispatch/submit-delivery': object(
    ['data'],
    {
      data: sellerDispatchResponse,
    },
  ),
  'POST /api/v1/consignments/:param/self-dispatch/confirm-delivery': object(
    ['data'],
    {
      data: sellerDispatchResponse,
    },
  ),
  'GET /api/v1/consignments/:param/eway-bill': object(['data'], {
    data: demoEwayResponse,
  }),
  'POST /api/v1/consignments/:param/eway-bill/demo': object(['data'], {
    data: demoEwayResponse,
  }),
  'GET /api/v1/driver/trips/:param/eway-bills': object(['data'], {
    data: { type: 'array', items: demoEwayResponse },
  }),
  'POST /api/v1/trips/:param/eway-bill/update-vehicle': object(['data'], {
    data: {
      ...demoEwayResponse,
      required: [
        ...demoEwayResponse.required,
        'updatedVehicleNumber',
        'updatedAt',
      ],
      properties: {
        ...demoEwayResponse.properties,
        updatedVehicleNumber: { type: 'string' },
        updatedAt: dateTime,
      },
    },
  }),
  'POST /api/v1/trips/:param/route/road-preview': object(['data'], {
    data: object(
      [
        'tripId',
        'tripVersion',
        'legs',
        'distanceM',
        'durationSeconds',
        'truckSafe',
        'source',
        'notice',
      ],
      {
        tripId: uuid,
        tripVersion: { type: 'integer', minimum: 1 },
        legs: {
          type: 'array',
          minItems: 1,
          maxItems: 5,
          items: object(
            [
              'sequence',
              'distanceM',
              'durationSeconds',
              'provider',
              'profile',
              'observedAt',
              'truckSafe',
            ],
            {
              sequence: { type: 'integer', minimum: 0 },
              distanceM: { type: 'integer', minimum: 0 },
              durationSeconds: { type: 'integer', minimum: 0 },
              provider: {
                type: 'string',
                enum: ['OPENROUTESERVICE', 'GEOAPIFY'],
              },
              profile: { type: 'string', enum: ['driving-car', 'drive'] },
              observedAt: dateTime,
              truckSafe: { type: 'boolean', const: false },
              geometry: object(['type', 'coordinates'], {
                type: { type: 'string', const: 'LineString' },
                coordinates: {
                  type: 'array',
                  minItems: 2,
                  maxItems: ROAD_GEOMETRY_MAX_POINTS,
                  items: {
                    type: 'array',
                    minItems: 2,
                    maxItems: 2,
                    items: { type: 'number' },
                  },
                },
              }),
            },
          ),
        },
        distanceM: { type: 'integer', minimum: 0 },
        durationSeconds: { type: 'integer', minimum: 0 },
        truckSafe: { type: 'boolean', const: false },
        source: { type: 'string', const: 'ROAD_PROVIDER_PREVIEW' },
        notice: { type: 'string' },
      },
    ),
  }),
  'POST /api/v1/trips/:param/route/road': object(['data'], {
    data: object(
      [
        'tripId',
        'vehicleId',
        'routeVersion',
        'routeTotalMinor',
        'source',
        'truckSafe',
        'tollsIncluded',
      ],
      {
        tripId: uuid,
        vehicleId: uuid,
        routeVersion: { type: 'integer', minimum: 1 },
        routeTotalMinor: moneyResponse,
        source: { type: 'string', const: 'ROAD_PROVIDER' },
        truckSafe: { type: 'boolean', const: false },
        tollsIncluded: { type: 'boolean', const: false },
      },
    ),
  }),
  'POST /api/v1/trips/:param/route/demo': object(['data'], {
    data: object(['tripId', 'vehicleId', 'routeTotalMinor', 'source'], {
      tripId: uuid,
      vehicleId: uuid,
      routeTotalMinor: moneyResponse,
      source: { type: 'string', const: 'DEMO' },
    }),
  }),
  'POST /api/v1/driver/trips/:param/start': object(['data'], {
    data: tripResponse,
  }),
  'POST /api/v1/driver/trips/:param/evidence': object(['data'], {
    data: evidenceResponse,
  }),
  'GET /api/v1/driver/trips/:param/load-manifest': object(['data'], {
    data: object(['tripId', 'quantityPrecision', 'consignments'], {
      tripId: uuid,
      quantityPrecision: { type: 'string', const: '0.0001' },
      consignments: {
        type: 'array',
        items: object(
          [
            'consignmentId',
            'consignmentRef',
            'sellerBusinessId',
            'loadStatus',
            'items',
          ],
          {
            consignmentId: uuid,
            consignmentRef: { type: 'string' },
            sellerBusinessId: uuid,
            loadStatus: { type: ['string', 'null'] },
            items: {
              type: 'array',
              items: object(
                [
                  'orderItemId',
                  'label',
                  'unitCode',
                  'orderedQuantity',
                  'loadedQuantity',
                ],
                {
                  orderItemId: uuid,
                  label: { type: 'string' },
                  unitCode: { type: 'string' },
                  orderedQuantity: { type: 'string' },
                  loadedQuantity: { type: ['string', 'null'] },
                },
              ),
            },
          },
        ),
      },
    }),
  }),
  'POST /api/v1/driver/trips/:param/load-events/:param/recheck': object(
    ['data'],
    {
      data: object(['eventId', 'status', 'rechecked'], {
        eventId: uuid,
        status: { type: 'string', const: 'RECORDED' },
        rechecked: { type: 'boolean' },
      }),
    },
  ),
  'POST /api/v1/driver/trips/:param/load-events': object(['data'], {
    data: loadEventResponse,
  }),
  'GET /api/v1/trips/:param/load-events': object(['data'], {
    data: {
      type: 'array',
      items: {
        ...loadEventResponse,
        required: [...loadEventResponse.required, 'items'],
        properties: {
          ...loadEventResponse.properties,
          items: { type: 'array', items: loadEventItemResponse },
        },
      },
    },
  }),
  'GET /api/v1/consignments/:param/load-events': object(['data'], {
    data: {
      type: 'array',
      items: {
        ...loadEventResponse,
        required: [...loadEventResponse.required, 'items'],
        properties: {
          ...loadEventResponse.properties,
          items: { type: 'array', items: loadEventItemResponse },
        },
      },
    },
  }),
  'POST /api/v1/trips/:param/load-events/:param/resolve': object(['data'], {
    data: loadEventResponse,
  }),
  'POST /api/v1/driver/trips/:param/incidents': object(['data'], {
    data: incidentResponse,
  }),
  'POST /api/v1/driver/sos': object(['data'], {
    data: object(['recordedAt', 'recipientCount'], {
      recordedAt: dateTime,
      recipientCount: { type: 'integer', minimum: 1 },
    }),
  }),
  'GET /api/v1/trips/:param/incidents': object(['data'], {
    data: { type: 'array', items: incidentResponse },
  }),
  'GET /api/v1/incidents/:param': object(['data'], {
    data: {
      ...incidentResponse,
      required: [...incidentResponse.required, 'updates'],
      properties: {
        ...incidentResponse.properties,
        updates: {
          type: 'array',
          items: object(['id', 'actor_user_id', 'message', 'created_at'], {
            id: uuid,
            actor_user_id: { type: 'string' },
            message: { type: 'string' },
            created_at: dateTime,
          }),
        },
      },
    },
  }),
  'POST /api/v1/incidents/:param/updates': object(['data'], {
    data: incidentUpdateResponse,
  }),
  'GET /api/v1/order-disputes': object(['data'], {
    data: { type: 'array', items: orderDisputeResponse },
  }),
  'POST /api/v1/order-disputes': object(['data'], {
    data: orderDisputeResponse,
  }),
  'GET /api/v1/order-disputes/:param': object(['data'], {
    data: {
      ...orderDisputeResponse,
      required: [...orderDisputeResponse.required, 'updates'],
      properties: {
        ...orderDisputeResponse.properties,
        updates: { type: 'array', items: orderDisputeUpdateResponse },
      },
    },
  }),
  'POST /api/v1/order-disputes/:param/updates': object(['data'], {
    data: orderDisputeUpdateResponse,
  }),
  'POST /api/v1/driver/trips/:param/exceptions': object(['data'], {
    data: tripExceptionResponse,
  }),
  'GET /api/v1/driver/trips/:param/exceptions': object(['data'], {
    data: { type: 'array', items: tripExceptionResponse },
  }),
  'GET /api/v1/trips/:param/exceptions': object(['data'], {
    data: { type: 'array', items: tripExceptionResponse },
  }),
  'POST /api/v1/trips/:param/exceptions/:param/resolve': object(['data'], {
    data: tripExceptionResponse,
  }),
  'POST /api/v1/driver/trips/:param/deliver': object(['data'], {
    data: tripResponse,
  }),
  'POST /api/v1/trips/:param/confirm-delivery': object(['data'], {
    data: tripResponse,
  }),
  'POST /api/v1/trips/:param/delivery-code': object(['data'], {
    data: object(['challengeId', 'code', 'expiresInSeconds', 'notice'], {
      challengeId: uuid,
      code: { type: 'string', pattern: '^[0-9]{6}$' },
      expiresInSeconds: { type: 'integer', const: 300 },
      notice: { type: 'string' },
    }),
  }),
  'POST /api/v1/driver/trips/:param/verify-delivery-otp': object(['data'], {
    data: object(
      [
        'tripId',
        'status',
        'proofOfDeliveryId',
        'buyerSignoffRequired',
        'codeVerified',
      ],
      {
        tripId: uuid,
        status: { type: 'string', const: 'DELIVERY_PENDING_CONFIRMATION' },
        proofOfDeliveryId: uuid,
        buyerSignoffRequired: { type: 'boolean', const: true },
        codeVerified: { type: 'boolean', const: true },
      },
    ),
  }),
  'POST /api/v1/trips/:param/consignments/:param/delivery-code': object(
    ['data'],
    {
      data: object(
        [
          'challengeId',
          'code',
          'tripId',
          'consignmentId',
          'expiresInSeconds',
          'notice',
        ],
        {
          challengeId: uuid,
          code: { type: 'string', pattern: '^[0-9]{6}$' },
          tripId: uuid,
          consignmentId: uuid,
          expiresInSeconds: { type: 'integer', const: 300 },
          notice: { type: 'string' },
        },
      ),
    },
  ),
  'POST /api/v1/driver/trips/:param/consignments/:param/verify-delivery-otp':
    object(['data'], {
      data: object(
        [
          'tripId',
          'consignmentId',
          'proofOfDeliveryId',
          'codeVerified',
          'buyerSignoffRequired',
        ],
        {
          tripId: uuid,
          consignmentId: uuid,
          proofOfDeliveryId: uuid,
          codeVerified: { type: 'boolean', const: true },
          buyerSignoffRequired: { type: 'boolean', const: true },
        },
      ),
    }),
  'POST /api/v1/trips/:param/consignments/:param/confirm-delivery': object(
    ['data'],
    {
      data: object(
        ['consignmentId', 'tripId', 'tripStatus', 'consignmentStatus'],
        {
          consignmentId: uuid,
          tripId: uuid,
          tripStatus: {
            type: 'string',
            enum: ['DELIVERY_PENDING_CONFIRMATION', 'DELIVERED'],
          },
          consignmentStatus: { type: 'string', const: 'DELIVERED' },
        },
      ),
    },
  ),
  'GET /api/v1/consignments/:param/road-route': object(['data'], {
    data: {
      oneOf: [
        object(['status', 'reason'], {
          status: { type: 'string', const: 'UNAVAILABLE' },
          reason: {
            type: 'string',
            enum: ['COORDINATES_MISSING', 'PROVIDER_UNAVAILABLE'],
          },
        }),
        object(
          [
            'status',
            'distanceM',
            'durationSeconds',
            'provider',
            'profile',
            'observedAt',
            'truckSafe',
          ],
          {
            status: { type: 'string', const: 'AVAILABLE' },
            distanceM: { type: 'integer', minimum: 0 },
            durationSeconds: { type: 'integer', minimum: 0 },
            provider: {
              type: 'string',
              enum: ['OPENROUTESERVICE', 'GEOAPIFY'],
            },
            profile: { type: 'string', enum: ['driving-car', 'drive'] },
            observedAt: dateTime,
            truckSafe: { type: 'boolean', const: false },
            notice: { type: 'string' },
          },
        ),
      ],
    },
  }),
  'POST /api/v1/packing/plan-preview': object(['data'], {
    data: object(
      [
        'lines',
        'packageCount',
        'grossWeightKgUpperBound',
        'volumeM3',
        'nonStackableFloorM2',
        'hasPartialPack',
        'measurementSource',
        'finalPackedMeasurementRequired',
      ],
      {
        lines: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          items: object(
            [
              'quantity',
              'unitsPerPack',
              'lengthMm',
              'widthMm',
              'heightMm',
              'grossWeightGrams',
              'stackable',
              'packageType',
              'packageCount',
              'partialPack',
              'grossWeightKgUpperBound',
              'volumeM3',
            ],
            {
              quantity: { type: 'string' },
              unitsPerPack: { type: 'string' },
              lengthMm: { type: 'integer', minimum: 1 },
              widthMm: { type: 'integer', minimum: 1 },
              heightMm: { type: 'integer', minimum: 1 },
              grossWeightGrams: { type: 'integer', minimum: 1 },
              stackable: { type: 'boolean' },
              packageType: { type: 'string' },
              packageCount: { type: 'integer', minimum: 1 },
              partialPack: { type: 'boolean' },
              grossWeightKgUpperBound: { type: 'string' },
              volumeM3: { type: 'string' },
            },
          ),
        },
        packageCount: { type: 'integer', minimum: 1 },
        grossWeightKgUpperBound: { type: 'string' },
        volumeM3: { type: 'string' },
        nonStackableFloorM2: { type: 'string' },
        hasPartialPack: { type: 'boolean' },
        measurementSource: {
          type: 'string',
          const: 'SELLER_DECLARED_PLANNING',
        },
        finalPackedMeasurementRequired: { type: 'boolean', const: false },
      },
    ),
  }),
  'POST /api/v1/freight-estimates/road-route': object(['data'], {
    data: {
      type: 'object',
      required: [
        'id',
        'distance_m',
        'amount_minor',
        'source',
        'route_provider',
        'route_observed_at',
        'notice',
      ],
      properties: {
        id: uuid,
        distance_m: { type: 'integer' },
        amount_minor: { $ref: '#/components/schemas/MoneyMinor' },
        source: { type: 'string', const: 'DEMO' },
        route_provider: {
          type: 'string',
          enum: ['OPENROUTESERVICE', 'GEOAPIFY'],
        },
        route_observed_at: dateTime,
        notice: { type: 'string' },
      },
      additionalProperties: true,
    },
  }),
  'GET /api/v1/lots/:param/images': object(['data'], {
    data: {
      type: 'array',
      items: object(
        ['id', 'width', 'height', 'signedUrl', 'expiresInSeconds'],
        {
          id: uuid,
          width: { type: 'integer' },
          height: { type: 'integer' },
          signedUrl: { type: 'string' },
          expiresInSeconds: { type: 'integer', const: 300 },
        },
      ),
    },
  }),
  'POST /api/v1/lots/:param/images/upload-intents': object(['data'], {
    data: object(
      ['imageId', 'bucket', 'path', 'signedUrl', 'token', 'expiresAt'],
      {
        imageId: uuid,
        bucket: { type: 'string' },
        path: { type: 'string' },
        signedUrl: { type: 'string' },
        token: { type: 'string' },
        expiresAt: dateTime,
      },
    ),
  }),
  'POST /api/v1/lots/:param/images/:param/complete': object(['data'], {
    data: object(['id', 'status'], {
      id: uuid,
      status: { type: 'string', const: 'READY' },
      width: { type: 'integer' },
      height: { type: 'integer' },
    }),
  }),
  'PUT /api/v1/driver/push-devices/:param': object(['data'], {
    data: object(['id', 'device_id', 'created_at', 'updated_at'], {
      id: uuid,
      device_id: uuid,
      created_at: dateTime,
      updated_at: dateTime,
    }),
  }),
  'GET /api/v1/realtime/token': object(['data'], {
    data: object(
      [
        'topic',
        'token',
        'expiresInSeconds',
        'supabaseUrl',
        'publishableKey',
        'private',
        'event',
      ],
      {
        topic: { type: 'string' },
        token: { type: 'string' },
        expiresInSeconds: { type: 'integer', const: 300 },
        supabaseUrl: { type: 'string', format: 'uri' },
        publishableKey: { type: 'string' },
        private: { type: 'boolean', const: true },
        event: { type: 'string', const: 'changed' },
      },
    ),
  }),
  'GET /api/v1/documents': object(['data'], {
    data: {
      type: 'array',
      items: object(
        [
          'id',
          'entityId',
          'entityType',
          'kind',
          'fileName',
          'mimeType',
          'fileSizeBytes',
          'storagePath',
          'verificationStatus',
          'createdAt',
          'simulated',
          'official',
        ],
        {
          id: uuid,
          entityId: uuid,
          entityType: { type: 'string', enum: ['VEHICLE'] },
          kind: {
            type: 'string',
            enum: [
              'REGISTRATION_CERTIFICATE',
              'FITNESS_CERTIFICATE',
              'INSURANCE_POLICY',
              'POLLUTION_UNDER_CONTROL',
              'NATIONAL_PERMIT',
            ],
          },
          documentNumber: { type: ['string', 'null'] },
          fileName: { type: 'string' },
          mimeType: {
            type: 'string',
            enum: ['application/pdf', 'image/jpeg', 'image/png'],
          },
          fileSizeBytes: { type: 'integer', minimum: 1, maximum: 10_485_760 },
          storagePath: { type: 'string' },
          verificationStatus: {
            type: 'string',
            enum: [
              'UPLOAD_PENDING',
              'PENDING_REVIEW',
              'DEMO_VERIFIED',
              'REJECTED',
            ],
          },
          status: { type: 'string' },
          rejectionReason: { type: ['string', 'null'] },
          validUntil: { type: ['string', 'null'], format: 'date' },
          uploadedAt: { type: ['string', 'null'], format: 'date-time' },
          verifiedAt: { type: ['string', 'null'], format: 'date-time' },
          reviewedByAuthUserId: { type: ['string', 'null'] },
          createdAt: dateTime,
          simulated: { type: 'boolean' },
          official: { type: 'boolean' },
        },
      ),
    },
  }),
  'GET /api/v1/app-context/:param': object(['data'], {
    data: object(['app', 'userId', 'displayName', 'state', 'context'], {
      app: { type: 'string', enum: ['vendor', 'fleet', 'driver'] },
      userId: { type: 'string' },
      displayName: nullableString,
      state: {
        type: 'string',
        enum: [
          'READY',
          'ONBOARDING_REQUIRED',
          'INVITATION_REQUIRED',
          'ACCESS_DENIED',
          'SUSPENDED',
          'AMBIGUOUS',
          'SESSION_BINDING_REQUIRED',
        ],
      },
      context: {
        anyOf: [
          object(['businessId', 'businessName', 'capabilities'], {
            businessId: uuid,
            businessName: { type: 'string' },
            capabilities: { type: 'array', items: { type: 'string' } },
          }),
          object(['driverId', 'driverName', 'fleetName', 'kycStatus'], {
            driverId: uuid,
            driverName: { type: 'string' },
            fleetName: { type: 'string' },
            kycStatus: { type: 'string' },
          }),
          { type: 'null' },
        ],
      },
      choices: {
        type: 'array',
        items: object(['businessId', 'businessName', 'capabilities'], {
          businessId: uuid,
          businessName: { type: 'string' },
          capabilities: { type: 'array', items: { type: 'string' } },
        }),
      },
    }),
  }),
  'GET /api/v1/me': object(['data'], {
    data: object(['userId', 'profile', 'businesses'], {
      userId: { type: 'string' },
      email: nullableString,
      phoneNumber: nullableString,
      profile: object(['display_name', 'status', 'created_at'], {
        display_name: { type: 'string' },
        status: { type: 'string' },
        created_at: dateTime,
      }),
      businesses: {
        type: 'array',
        items: object(
          [
            'id',
            'public_ref',
            'name',
            'kind',
            'status',
            'role',
            'capabilities',
          ],
          {
            id: uuid,
            public_ref: { type: 'string' },
            name: { type: 'string' },
            kind: { type: 'string' },
            status: { type: 'string' },
            role: { type: 'string' },
            capabilities: { type: 'array', items: { type: 'string' } },
          },
        ),
      },
    }),
  }),
  'GET /api/v1/driver/dashboard': object(['data'], {
    data: object(
      ['driver', 'standingVehicle', 'activeAssignment', 'displayVehicle'],
      {
        driver: object(
          [
            'id',
            'publicRef',
            'fullName',
            'status',
            'kycStatus',
            'dutyStatus',
            'dutyStatusUpdatedAt',
          ],
          {
            id: uuid,
            publicRef: { type: 'string' },
            fullName: { type: 'string' },
            status: { type: 'string' },
            kycStatus: { type: 'string' },
            dutyStatus: {
              type: 'string',
              enum: ['on_duty', 'off_duty', 'on_trip', 'break'],
            },
            dutyStatusUpdatedAt: dateTime,
          },
        ),
        standingVehicle: nullableVehicle,
        activeAssignment: {
          type: ['object', 'null'],
          additionalProperties: false,
          required: [
            'assignment_id',
            'assignment_status',
            'trip_id',
            'trip_ref',
            'trip_status',
            'vehicle_id',
            'registration_number',
            'vehicle_status',
            'verification_status',
          ],
          properties: {
            assignment_id: uuid,
            assignment_status: { type: 'string' },
            trip_id: uuid,
            trip_ref: { type: 'string' },
            trip_status: { type: 'string' },
            vehicle_id: uuid,
            registration_number: { type: 'string' },
            vehicle_status: { type: 'string' },
            verification_status: { type: 'string' },
          },
        },
        displayVehicle: {
          ...nullableVehicle,
          properties: {
            ...vehicleSummary.properties,
            source: {
              type: 'string',
              enum: ['TRIP_ASSIGNMENT', 'STANDING_ASSIGNMENT'],
            },
          },
          required: [...vehicleSummary.required, 'source'],
        },
      },
    ),
  }),
  'GET /api/v1/orders': object(['data'], {
    data: object(['buyerOrders', 'sellerOrders'], {
      buyerOrders: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: true,
          required: [
            'id',
            'public_ref',
            'status',
            'placed_at',
            'financialScope',
            'goods_subtotal_minor',
            'total_minor',
          ],
          properties: {
            id: uuid,
            financialScope: { type: 'string', enum: ['BUYER_ORDER'] },
            public_ref: { type: 'string' },
            status: { type: 'string' },
            placed_at: dateTime,
            goods_subtotal_minor: moneyResponse,
            total_minor: moneyResponse,
            offer_id: { type: ['string', 'null'], format: 'uuid' },
          },
        },
      },
      sellerOrders: {
        type: 'array',
        items: object(['id', 'public_ref', 'status', 'placed_at', 'offer_id'], {
          id: uuid,
          public_ref: { type: 'string' },
          status: { type: 'string' },
          placed_at: dateTime,
          offer_id: { type: ['string', 'null'], format: 'uuid' },
        }),
      },
    }),
  }),
  'GET /api/v1/orders/:param': object(['data'], {
    data: {
      type: 'object',
      additionalProperties: true,
      required: [
        'id',
        'public_ref',
        'status',
        'goods_subtotal_minor',
        'freight_total_minor',
        'total_minor',
        'advance_due_minor',
        'items',
        'consignments',
        'journey',
        'paymentRecords',
        'advancePaymentRecord',
        'balancePaymentRecord',
        'financialScope',
        'freightView',
        'landedTotalMinor',
        'paymentSummary',
      ],
      properties: {
        id: uuid,
        public_ref: { type: 'string' },
        status: { type: 'string' },
        goods_subtotal_minor: moneyResponse,
        freight_total_minor: { anyOf: [moneyResponse, { type: 'null' }] },
        freightView: z.toJSONSchema(freightViewSchema),
        landedTotalMinor: { anyOf: [moneyResponse, { type: 'null' }] },
        total_minor: moneyResponse,
        advance_due_minor: { anyOf: [moneyResponse, { type: 'null' }] },
        financialScope: {
          type: 'string',
          enum: ['BUYER_ORDER', 'SELLER_GOODS'],
        },
        paymentSummary: {
          anyOf: [z.toJSONSchema(orderPaymentSummarySchema), { type: 'null' }],
        },
        items: { type: 'array', items: orderItemResponse },
        advance_schedule: {
          type: 'string',
          enum: ['LEGACY_GOODS_20_FREIGHT_FULL', 'UPFRONT_20_TOTAL'],
        },
        version: { type: 'integer', minimum: 1 },
        consignments: { type: 'array', items: consignmentResponse },
        journey: { type: 'array', items: orderJourney },
        paymentRecords: { type: 'array', items: paymentRecord },
        advancePaymentRecord: { ...paymentRecord, type: ['object', 'null'] },
        balancePaymentRecord: { ...paymentRecord, type: ['object', 'null'] },
      },
    },
  }),
  'GET /api/v1/notifications': object(['data', 'unreadCount', 'pageInfo'], {
    data: { type: 'array', maxItems: 100, items: notification },
    unreadCount: { type: 'integer', minimum: 0 },
    pageInfo: object(['nextCursor'], {
      nextCursor: { type: ['string', 'null'], maxLength: 256 },
    }),
  }),
  'GET /api/v1/fleet-businesses/:param/notifications': object(
    ['data', 'unreadCount', 'pageInfo'],
    {
      data: { type: 'array', maxItems: 100, items: notification },
      unreadCount: { type: 'integer', minimum: 0 },
      pageInfo: object(['nextCursor'], {
        nextCursor: { type: ['string', 'null'], maxLength: 256 },
      }),
    },
  ),
  'POST /api/v1/fleet-businesses/:param/notifications/read-all': object(
    ['data'],
    {
      data: object(['updatedCount'], {
        updatedCount: { type: 'integer', minimum: 0 },
      }),
    },
  ),
  'PATCH /api/v1/fleet-businesses/:param/notifications/:param/read': object(
    ['data'],
    {
      data: notification,
    },
  ),
  'POST /api/v1/notifications/read-all': object(['data'], {
    data: object(['updatedCount'], {
      updatedCount: { type: 'integer', minimum: 0 },
    }),
  }),
  'POST /api/v1/notifications/:param/read': object(['data'], {
    data: notification,
  }),
  'PATCH /api/v1/notifications/:param/read': object(['data'], {
    data: notification,
  }),
  'GET /api/v1/orders/:param/payment-readiness': object(['data'], {
    data: object(
      [
        'orderId',
        'status',
        'missingFreightConsignmentIds',
        'freightByConsignment',
        'canPayAdvance',
        'advanceDueMinor',
      ],
      {
        orderId: uuid,
        status: { type: 'string' },
        missingFreightConsignmentIds: { type: 'array', items: uuid },
        orderVersion: { type: 'integer', minimum: 1 },
        advanceSchedule: {
          type: 'string',
          enum: ['LEGACY_GOODS_20_FREIGHT_FULL', 'UPFRONT_20_TOTAL'],
        },
        goodsSubtotalMinor: moneyResponse,
        freightTotalMinor: moneyResponse,
        totalMinor: moneyResponse,
        requiresCheckoutConsent: { type: 'boolean' },
        freightByConsignment: {
          type: 'array',
          items: object(
            ['consignmentId', 'state', 'estimateId', 'amountMinor'],
            {
              consignmentId: uuid,
              state: {
                type: 'string',
                enum: ['ACCEPTED', 'ESTIMATED', 'UNKNOWN'],
              },
              estimateId: { type: ['string', 'null'], format: 'uuid' },
              amountMinor: { type: ['string', 'null'], pattern: '^[0-9]+$' },
            },
          ),
        },
        canPayAdvance: { type: 'boolean' },
        advanceDueMinor: moneyResponse,
      },
    ),
  }),
  'GET /api/v1/consignments/:param/pickup-code-readiness': object(['data'], {
    data: object(
      [
        'consignmentId',
        'consignmentStatus',
        'cargoReady',
        'quoteState',
        'assignmentReady',
        'canIssueCode',
        'blocker',
        'tripId',
        'serverNow',
        'codeState',
        'challengeId',
        'codeExpiresAt',
        'reissueAt',
        'retryAfterSeconds',
      ],
      {
        tripId: { type: ['string', 'null'], format: 'uuid' },
        serverNow: dateTime,
        codeState: {
          type: 'string',
          enum: ['NONE', 'ACTIVE', 'EXPIRED', 'REVOKED', 'VERIFIED'],
        },
        challengeId: { type: ['string', 'null'], format: 'uuid' },
        codeExpiresAt: { ...dateTime, type: ['string', 'null'] },
        reissueAt: { ...dateTime, type: ['string', 'null'] },
        retryAfterSeconds: { type: 'integer', minimum: 0, maximum: 60 },
        consignmentId: uuid,
        consignmentStatus: { type: 'string' },
        cargoReady: { type: 'boolean' },
        quoteState: {
          type: 'string',
          enum: ['AWAITING_FLEET', 'AWAITING_BUYER', 'ACCEPTED'],
        },
        assignmentReady: { type: 'boolean' },
        canIssueCode: { type: 'boolean' },
        blocker: {
          oneOf: [
            { type: 'null' },
            object(['code', 'responsibleRole', 'action'], {
              code: {
                type: 'string',
                enum: [
                  'FREIGHT_PRICE_REQUIRED',
                  'CONSIGNMENT_UNAVAILABLE',
                  'TRIP_ASSIGNMENT_AMBIGUOUS',
                  'PICKUP_ALREADY_VERIFIED',
                  'PICKUP_CODE_RATE_LIMIT',
                  'FREIGHT_NOT_ACCEPTED',
                  'CARGO_NOT_READY',
                  'TRIP_NOT_ASSIGNED',
                ],
              },
              responsibleRole: {
                type: 'string',
                enum: ['SELLER', 'FLEET', 'BUYER', 'DRIVER'],
              },
              action: { type: 'string' },
            }),
          ],
        },
      },
    ),
  }),
  'POST /api/v1/orders/:param/payments/demo': object(['data'], {
    data: {
      ...paymentRecord,
      required: [
        ...paymentRecord.required,
        'transportRequests',
        'dispatchStatus',
        'notice',
      ],
      properties: {
        ...paymentRecord.properties,
        order_id: uuid,
        transportRequests: { type: 'array', items: transportRequestResponse },
        dispatchStatus: { type: 'string', enum: ['OPEN_POOL', 'READY'] },
        notice: { type: 'string', const: 'DEMO — NO REAL MONEY MOVED' },
      },
    },
  }),
  'POST /api/v1/orders/:param/invoice-drafts': object(['data'], {
    data: invoiceDraft,
  }),
  'GET /api/v1/orders/:param/invoice-drafts': object(['data'], {
    data: { type: 'array', maxItems: 100, items: invoiceDraft },
  }),
  'GET /api/v1/orders/:param/invoice-drafts/:param': object(['data'], {
    data: invoiceDraft,
  }),
  'POST /api/v1/offers': object(['data'], { data: offerRow }),
  'POST /api/v1/offers/:param/publish': object(['data'], { data: offerRow }),
  'POST /api/v1/offers/:param/respond': object(['data'], { data: offerRow }),
  'POST /api/v1/offers/:param/withdraw': object(['data'], { data: offerRow }),
  'GET /api/v1/offers/open': object(['data'], {
    data: { type: 'array', maxItems: 100, items: offerRow },
  }),
  'GET /api/v1/offers/mine': object(['data'], {
    data: { type: 'array', maxItems: 100, items: offerFeedRow },
  }),
  'GET /api/v1/offers': object(['data'], {
    data: { type: 'array', maxItems: 100, items: offerFeedRow },
  }),
  'GET /api/v1/offers/:param': object(['data'], { data: offerDetail }),
  'GET /api/v1/offers/:param/messages': object(['data', 'page'], {
    data: { type: 'array', maxItems: 100, items: offerMessage },
    page: object(['hasMore', 'nextBefore'], {
      hasMore: { type: 'boolean' },
      nextBefore: { type: ['string', 'null'], format: 'uuid' },
    }),
  }),
  'POST /api/v1/offers/:param/messages': object(['data'], {
    data: offerMessage,
  }),
  'GET /api/v1/transport-requests': object(['data'], {
    data: { type: 'array', items: transportRequestReadResponse },
  }),
  'GET /api/v1/transport-requests/:param': object(['data'], {
    data: transportRequestReadResponse,
  }),
  'GET /api/v1/transport-requests/:param/vehicle-fit-preview': object(
    ['data'],
    {
      data: object(
        [
          'requestId',
          'requestStatus',
          'consignmentId',
          'cargoVersion',
          'packingVersion',
          'window',
          'assessedAt',
          'binding',
          'candidates',
        ],
        {
          requestId: { type: 'string', format: 'uuid' },
          requestStatus: { type: 'string' },
          consignmentId: { type: 'string', format: 'uuid' },
          cargoVersion: { type: 'integer', minimum: 1 },
          packingVersion: { type: ['integer', 'null'], minimum: 1 },
          window: {
            anyOf: [
              { type: 'null' },
              object(['plannedStartAt', 'plannedEndAt'], {
                plannedStartAt: dateTime,
                plannedEndAt: dateTime,
              }),
            ],
          },
          assessedAt: dateTime,
          binding: { type: 'boolean', const: false },
          candidates: {
            type: 'array',
            maxItems: 100,
            items: object(
              [
                'vehicleId',
                'cargoVersion',
                'packingVersion',
                'staticChecksPassed',
                'reasons',
                'windowAssessment',
                'physicalFitReviewRequired',
                'scheduleAndReservationReviewRequired',
                'binding',
              ],
              {
                vehicleId: { type: 'string', format: 'uuid' },
                cargoVersion: { type: 'integer', minimum: 1 },
                packingVersion: { type: ['integer', 'null'], minimum: 1 },
                staticChecksPassed: { type: 'boolean' },
                reasons: {
                  type: 'array',
                  items: {
                    type: 'string',
                    enum: [
                      'PACKING_DECLARATION_REQUIRED',
                      'CARGO_MEASUREMENTS_REQUIRED',
                      'VEHICLE_NOT_AVAILABLE',
                      'VEHICLE_DOCUMENT_REVIEW_REQUIRED',
                      'PAYLOAD_EXCEEDED',
                      'VOLUME_EXCEEDED',
                      'VEHICLE_INCOMPATIBLE',
                      'VEHICLE_CARGO_LENGTH_REQUIRED',
                    ],
                  },
                },
                windowAssessment: {
                  type: 'string',
                  enum: [
                    'NOT_CHECKED',
                    'RECORDED_CONFLICT',
                    'NO_RECORDED_CONFLICT',
                  ],
                },
                physicalFitReviewRequired: { type: 'boolean', const: true },
                scheduleAndReservationReviewRequired: {
                  type: 'boolean',
                  const: true,
                },
                binding: { type: 'boolean', const: false },
              },
            ),
          },
        },
      ),
    },
  ),
  'POST /api/v1/transport-requests': object(['data'], {
    data: transportRequestResponse,
  }),
  'POST /api/v1/transport-requests/:param/accept': object(['data'], {
    data: {
      ...transportRequestResponse,
      required: [
        ...transportRequestResponse.required,
        'consignmentStatus',
        'planningState',
      ],
      properties: {
        ...transportRequestResponse.properties,
        consignmentStatus: { type: 'string' },
        planningState: { type: 'string', const: 'READY_TO_PLAN' },
        cargoReady: { type: 'boolean' },
      },
    },
  }),
  'GET /api/v1/fleet/metrics': object(['data'], {
    data: object(
      [
        'totalVehicles',
        'activeVehicles',
        'maintenanceVehicles',
        'unavailableVehicles',
        'totalDrivers',
        'onDutyDrivers',
        'pendingRequestsCount',
        'activeTripsCount',
        'monthlyCompletedTrips',
        'fleetUtilizationRate',
      ],
      Object.fromEntries(
        [
          'totalVehicles',
          'activeVehicles',
          'maintenanceVehicles',
          'unavailableVehicles',
          'totalDrivers',
          'onDutyDrivers',
          'pendingRequestsCount',
          'activeTripsCount',
          'monthlyCompletedTrips',
          'fleetUtilizationRate',
        ].map((key) => [key, { type: 'number', minimum: 0 }]),
      ),
    ),
  }),
  'GET /api/v1/trips/:param/location': object(['data'], {
    data: locationResult,
  }),
  'GET /api/v1/driver/trips/:param/location': object(['data'], {
    data: locationResult,
  }),
  'PUT /api/v1/driver/duty-status': object(['data'], {
    data: object(['id', 'duty_status', 'duty_status_updated_at'], {
      id: uuid,
      duty_status: {
        type: 'string',
        enum: ['on_duty', 'off_duty', 'on_trip', 'break'],
      },
      duty_status_updated_at: dateTime,
    }),
  }),
};
const platformCase = object(
  ['kind', 'id', 'status', 'title', 'created_at', 'business_id'],
  {
    kind: { type: 'string', enum: ['SUPPORT', 'DISPUTE', 'INCIDENT'] },
    id: uuid,
    status: { type: 'string' },
    title: { type: 'string' },
    created_at: dateTime,
    business_id: uuid,
    business_ref: nullableString,
    assigned_to: nullableString,
    triage_updated_at: { type: ['string', 'null'], format: 'date-time' },
  },
);
const platformPage = (item) =>
  object(['data', 'nextOffset'], {
    data: { type: 'array', items: item },
    nextOffset: { type: ['integer', 'null'], minimum: 0 },
  });
responseSchemas['GET /api/v1/platform/me'] = object(['data'], {
  data: object(['userId', 'email', 'role'], {
    userId: { type: 'string' },
    email: nullableString,
    role: { type: 'string', enum: ['SUPER_ADMIN', 'ADMIN'] },
  }),
});
responseSchemas['GET /api/v1/platform/overview'] = object(['data'], {
  data: object(['checkedAt', 'worker', 'jobs', 'outbox', 'cases'], {
    checkedAt: dateTime,
    worker: object(['lastCompletedAt', 'stale'], {
      lastCompletedAt: { type: ['string', 'null'], format: 'date-time' },
      stale: { type: 'boolean' },
    }),
    jobs: object(['pending', 'failed'], {
      pending: { type: 'integer' },
      failed: { type: 'integer' },
    }),
    outbox: object(['pending', 'dead_lettered'], {
      pending: { type: 'integer' },
      dead_lettered: { type: 'integer' },
    }),
    cases: object(['support_open', 'dispute_open', 'incident_open'], {
      support_open: { type: 'integer' },
      dispute_open: { type: 'integer' },
      incident_open: { type: 'integer' },
    }),
  }),
});
responseSchemas['GET /api/v1/platform/cases'] = platformPage(platformCase);
responseSchemas['GET /api/v1/platform/assignees'] = object(['data'], {
  data: {
    type: 'array',
    items: object(['user_id', 'display_name'], {
      user_id: { type: 'string' },
      display_name: { type: 'string' },
    }),
  },
});
responseSchemas['GET /api/v1/platform/cases/:param/:param'] = object(['data'], {
  data: {
    type: 'object',
    additionalProperties: true,
    required: [
      'id',
      'kind',
      'status',
      'title',
      'description',
      'assignedTo',
      'notes',
    ],
    properties: {
      id: uuid,
      kind: { type: 'string', enum: ['SUPPORT', 'DISPUTE', 'INCIDENT'] },
      status: { type: 'string' },
      title: { type: 'string' },
      description: { type: 'string' },
      assignedTo: nullableString,
      notes: {
        type: 'array',
        items: object(['id', 'body', 'created_by', 'created_at'], {
          id: uuid,
          body: { type: 'string' },
          created_by: { type: 'string' },
          created_at: dateTime,
        }),
      },
    },
  },
});
responseSchemas['POST /api/v1/platform/cases/:param/:param/triage'] = object(
  ['data'],
  {
    data: object(['replayed'], { replayed: { type: 'boolean' } }),
  },
);
responseSchemas['GET /api/v1/platform/lookup'] = object(['data'], {
  data: object(['type', 'record', 'timeline'], {
    type: { type: 'string', enum: ['business', 'order', 'trip'] },
    record: {
      type: 'object',
      additionalProperties: true,
      required: ['id', 'public_ref'],
      properties: { id: uuid, public_ref: { type: 'string' } },
    },
    timeline: {
      type: 'array',
      items: object(['kind', 'created_at'], {
        kind: { type: 'string' },
        created_at: dateTime,
      }),
    },
  }),
});
responseSchemas['GET /api/v1/platform/audit'] = platformPage(
  object(['id', 'actor_user_id', 'action', 'created_at'], {
    id: uuid,
    actor_user_id: { type: 'string' },
    action: { type: 'string' },
    target_kind: nullableString,
    target_id: nullableString,
    reason: nullableString,
    request_id: nullableString,
    created_at: dateTime,
  }),
);
responseSchemas['GET /api/v1/platform/staff'] = object(['data'], {
  data: {
    anyOf: [
      {
        type: 'array',
        items: object(['user_id', 'email', 'staff_role', 'is_active'], {
          user_id: { type: 'string' },
          email,
          staff_role: { type: 'string' },
          is_active: { type: 'boolean' },
        }),
      },
      object(['user_id', 'email'], { user_id: { type: 'string' }, email }),
      { type: 'null' },
    ],
  },
});
responseSchemas['POST /api/v1/platform/staff'] = object(['data'], {
  data: object(['replayed'], { replayed: { type: 'boolean' } }),
});
const manualDocumentKind = {
  type: 'string',
  enum: ['DRIVER_ASSET', 'VEHICLE_DOCUMENT'],
};
const manualDocumentDecision = {
  type: 'string',
  enum: ['MANUALLY_REVIEWED', 'REJECTED', 'SUSPECTED_FORGERY'],
};
const manualReviewRecord = object(
  [
    'id',
    'decision',
    'checks_performed',
    'reason',
    'expires_on',
    'reviewer_user_id',
    'created_at',
  ],
  {
    id: uuid,
    decision: manualDocumentDecision,
    checks_performed: { type: 'array', items: { type: 'string' } },
    reason: { type: 'string' },
    expires_on: { type: ['string', 'null'], format: 'date' },
    reviewer_user_id: { type: 'string' },
    created_at: dateTime,
  },
);
const fleetDriverKycFields =
  responseSchemas['GET /api/v1/drivers/:param/kyc-documents'].properties.data
    .properties.documents.items.properties;
fleetDriverKycFields.signedReadUrl = {
  type: ['string', 'null'],
  format: 'uri',
};
fleetDriverKycFields.expiresInSeconds = {
  type: ['integer', 'null'],
  enum: [300, null],
};
responseSchemas[
  'POST /api/v1/trips'
].properties.data.properties.capacityHoldId = {
  type: ['string', 'null'],
  format: 'uuid',
};
requestSchemas['POST /api/v1/transport-requests/:param/capacity-hold'] =
  runtimeInputSchema(capacityHoldInput);
requestSchemas['POST /api/v1/transport-requests/:param/capacity-hold/release'] =
  runtimeInputSchema(capacityHoldReleaseInput);
for (const path of [
  'GET /api/v1/transport-requests/:param/capacity-hold',
  'POST /api/v1/transport-requests/:param/capacity-hold',
  'POST /api/v1/transport-requests/:param/capacity-hold/release',
])
  responseSchemas[path] = runtimeInputSchema(capacityHoldResult);
responseSchemas['GET /api/v1/transport-requests/:param/dispatch-state'] =
  runtimeInputSchema(dispatchRecoverySchema);
responseSchemas['POST /api/v1/trips/:param/unfinished-schedule'] = object(
  ['data'],
  {
    data: object(['id', 'version', 'planned_start_at', 'planned_end_at'], {
      id: { type: 'string', format: 'uuid' },
      version: { type: 'integer', minimum: 1 },
      planned_start_at: { type: 'string', format: 'date-time' },
      planned_end_at: { type: 'string', format: 'date-time' },
    }),
  },
);
responseSchemas['GET /api/v1/verification-feedback/:param/:param'] =
  runtimeInputSchema(verificationFeedbackResultSchema);
responseSchemas['GET /api/v1/platform/verifications'] = runtimeInputSchema(
  verificationQueueResultSchema,
);
responseSchemas['GET /api/v1/platform/verifications/:param/:param'] =
  runtimeInputSchema(verificationDetailResultSchema);
responseSchemas['POST /api/v1/platform/verifications/:param/:param'] =
  runtimeInputSchema(verificationDecisionResultSchema);
responseSchemas['GET /api/v1/platform/document-review-queue'] = platformPage(
  object(
    [
      'kind',
      'id',
      'subject_id',
      'owner_business_id',
      'document_type',
      'uploaded_at',
      'created_at',
      'latest_decision',
      'reviewed_at',
    ],
    {
      kind: manualDocumentKind,
      id: uuid,
      subject_id: uuid,
      owner_business_id: uuid,
      document_type: { type: 'string' },
      uploaded_at: dateTime,
      created_at: dateTime,
      latest_decision: { anyOf: [manualDocumentDecision, { type: 'null' }] },
      reviewed_at: { type: ['string', 'null'], format: 'date-time' },
    },
  ),
);
responseSchemas['GET /api/v1/platform/document-reviews/:param/:param'] = object(
  ['data'],
  {
    data: object(
      [
        'kind',
        'id',
        'subjectId',
        'ownerBusinessId',
        'documentType',
        'status',
        'mimeType',
        'sizeBytes',
        'uploadedAt',
        'submittedByAuthUserId',
        'validUntil',
        'signedReadUrl',
        'expiresInSeconds',
        'reviews',
        'officialVerification',
      ],
      {
        kind: manualDocumentKind,
        id: uuid,
        subjectId: uuid,
        ownerBusinessId: uuid,
        documentType: { type: 'string' },
        status: { type: 'string' },
        mimeType: { type: 'string' },
        sizeBytes: { type: 'integer' },
        uploadedAt: { type: ['string', 'null'], format: 'date-time' },
        submittedByAuthUserId: nullableString,
        validUntil: { type: ['string', 'null'], format: 'date' },
        signedReadUrl: nullableString,
        expiresInSeconds: { type: ['integer', 'null'] },
        reviews: { type: 'array', items: manualReviewRecord },
        officialVerification: { type: 'boolean', const: false },
      },
    ),
  },
);
responseSchemas['POST /api/v1/platform/document-reviews/:param/:param'] =
  object(['data'], {
    data: object(
      [
        'id',
        'decision',
        'checks_performed',
        'reason',
        'expires_on',
        'reviewer_user_id',
        'created_at',
        'officialVerification',
        'notice',
      ],
      {
        ...manualReviewRecord.properties,
        officialVerification: { type: 'boolean', const: false },
        notice: { type: 'string' },
      },
    ),
  });
const bankInstructionStatus = {
  type: 'string',
  enum: [
    'INSTRUCTED',
    'ACKNOWLEDGED',
    'PAYER_CLAIMED',
    'PAYEE_CONFIRMED',
    'DISPUTED',
    'REVERSED',
    'VOIDED',
  ],
};
const bankStatusResponse = object(['data'], {
  data: object(['id', 'status'], {
    id: uuid,
    status: bankInstructionStatus,
    notice: { type: 'string' },
    confirmedAmountMinor: { type: 'string', pattern: '^[0-9]+$' },
  }),
});
const bankBeneficiarySummary = object(
  ['businessId', 'version', 'accountHolder', 'ifsc', 'updatedAt'],
  {
    businessId: uuid,
    version: { type: 'integer' },
    accountHolder: { type: 'string' },
    ifsc: { type: 'string' },
    accountLast4: { type: 'string' },
    accountNumber: { type: 'string' },
    updatedAt: dateTime,
  },
);
responseSchemas['PUT /api/v1/businesses/:param/bank-beneficiary'] = object(
  ['data'],
  {
    data: bankBeneficiarySummary,
  },
);
responseSchemas['GET /api/v1/businesses/:param/bank-beneficiary'] = object(
  ['data'],
  {
    data: bankBeneficiarySummary,
  },
);
const bankInstructionSummary = object(
  [
    'id',
    'status',
    'paymentReference',
    'amountMinor',
    'currency',
    'purpose',
    'payerBusinessId',
    'payeeBusinessId',
  ],
  {
    id: uuid,
    status: bankInstructionStatus,
    paymentReference: { type: 'string' },
    amountMinor: { type: 'string', pattern: '^[0-9]+$' },
    currency: { type: 'string', const: 'INR' },
    purpose: { type: 'string', enum: ['GOODS', 'FREIGHT'] },
    payerBusinessId: uuid,
    payeeBusinessId: uuid,
    orderVersion: { type: 'integer' },
    freightEstimateId: { anyOf: [uuid, { type: 'null' }] },
    beneficiary: object(
      ['version', 'accountHolder', 'ifsc', 'accountNumber', 'accountLast4'],
      {
        version: { type: 'integer' },
        accountHolder: { type: 'string' },
        ifsc: { type: 'string' },
        accountNumber: { type: 'string' },
        accountLast4: { type: 'string' },
      },
    ),
    claimedUtr: nullableString,
    claimedAmountMinor: nullableString,
    confirmedAmountMinor: nullableString,
    createdAt: dateTime,
    updatedAt: dateTime,
  },
);
responseSchemas['POST /api/v1/consignments/:param/bank-instructions'] = object(
  ['data'],
  {
    data: bankInstructionSummary,
  },
);
responseSchemas['GET /api/v1/consignments/:param/bank-instructions'] = object(
  ['data'],
  {
    data: {
      type: 'array',
      items: {
        ...structuredClone(bankInstructionSummary),
        required: [...bankInstructionSummary.required, 'consignmentId'],
        properties: {
          ...structuredClone(bankInstructionSummary.properties),
          consignmentId: uuid,
        },
      },
    },
  },
);
responseSchemas['POST /api/v1/orders/:param/bank-release'] = object(['data'], {
  data: object(['orderId', 'status', 'totalMinor', 'transportRequests'], {
    orderId: uuid,
    status: { type: 'string', const: 'CONFIRMED' },
    totalMinor: { type: 'string', pattern: '^[0-9]+$' },
    transportRequests: {
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    },
  }),
});
responseSchemas['GET /api/v1/bank-instructions/:param/events'] = object(
  ['data'],
  {
    data: {
      type: 'array',
      items: object(
        ['id', 'kind', 'actor_user_id', 'business_id', 'created_at'],
        {
          id: uuid,
          kind: { type: 'string' },
          actor_user_id: { type: 'string' },
          business_id: uuid,
          details: { type: 'object', additionalProperties: true },
          created_at: dateTime,
        },
      ),
    },
  },
);
for (const action of [
  'acknowledge-beneficiary',
  'claim',
  'confirm-credit',
  'dispute',
  'withdraw-dispute',
  'record-reversal',
]) {
  responseSchemas[`POST /api/v1/bank-instructions/:param/${action}`] =
    bankStatusResponse;
}
responseSchemas[
  'POST /api/v1/bank-instructions/:param/receipt-upload-intents'
] = object(['data'], {
  data: object(
    [
      'storagePath',
      'signedUploadUrl',
      'token',
      'bucket',
      'mimeType',
      'sizeBytes',
    ],
    {
      storagePath: { type: 'string' },
      signedUploadUrl: { type: 'string', format: 'uri' },
      token: { type: 'string' },
      bucket: { type: 'string' },
      mimeType: { type: 'string' },
      sizeBytes: { type: 'integer' },
    },
  ),
});
responseSchemas['GET /api/v1/bank-instructions/:param/receipt'] = object(
  ['data'],
  {
    data: object(['signedReadUrl', 'expiresInSeconds'], {
      signedReadUrl: { type: 'string', format: 'uri' },
      expiresInSeconds: { type: 'integer' },
    }),
  },
);
const ewayDecisionResponse = object(['applicability'], {
  applicability: {
    type: 'string',
    enum: ['UNDECIDED', 'REQUIRED', 'NOT_REQUIRED'],
  },
  consignment_id: uuid,
  reason: { type: 'string' },
  generator_business_id: { anyOf: [uuid, { type: 'null' }] },
  generator_role: {
    anyOf: [
      { type: 'string', enum: ['SELLER', 'BUYER', 'TRANSPORTER'] },
      { type: 'null' },
    ],
  },
  generator_identifier: nullableString,
  version: { type: 'integer' },
  decided_by: { type: 'string' },
  updated_at: dateTime,
});
const ewayBillSummary = object(
  ['id', 'status', 'bill_number', 'valid_until', 'vehicle_number'],
  {
    id: uuid,
    decision_version: { type: 'integer' },
    bill_number: { type: 'string' },
    invoice_reference: { type: 'string' },
    issued_at: dateTime,
    valid_until: dateTime,
    vehicle_number: { type: 'string' },
    status: {
      type: 'string',
      enum: [
        'UPLOAD_PENDING',
        'PARTY_SUPPLIED',
        'MANUALLY_REVIEWED',
        'REJECTED',
        'CANCELLED',
      ],
    },
    submitted_by: { type: 'string' },
    reviewed_by: nullableString,
    review_note: nullableString,
    reviewed_at: { anyOf: [dateTime, { type: 'null' }] },
    created_at: dateTime,
  },
);
responseSchemas['GET /api/v1/consignments/:param/eway'] = object(['data'], {
  data: object(
    [
      'consignmentId',
      'sellerBusinessId',
      'buyerBusinessId',
      'consignmentStatus',
      'pickupStarted',
      'gateEnabled',
      'generators',
      'assignedVehicles',
      'decision',
      'bills',
      'events',
      'notice',
    ],
    {
      consignmentId: uuid,
      sellerBusinessId: uuid,
      buyerBusinessId: uuid,
      consignmentStatus: { type: 'string' },
      pickupStarted: { type: 'boolean' },
      gateEnabled: { type: 'boolean' },
      assignedVehicles: { type: 'array', items: { type: 'string' } },
      generators: {
        type: 'array',
        items: object(['businessId', 'role', 'name'], {
          businessId: uuid,
          role: { type: 'string', enum: ['SELLER', 'BUYER', 'TRANSPORTER'] },
          name: nullableString,
        }),
      },
      decision: ewayDecisionResponse,
      bills: { type: 'array', items: ewayBillSummary },
      events: {
        type: 'array',
        items: object(['id', 'kind', 'created_at'], {
          id: uuid,
          bill_id: { anyOf: [uuid, { type: 'null' }] },
          kind: { type: 'string' },
          actor_user_id: { type: 'string' },
          details: { type: 'object', additionalProperties: true },
          created_at: dateTime,
        }),
      },
      notice: { type: 'string' },
    },
  ),
});
responseSchemas['PUT /api/v1/consignments/:param/eway/decision'] = object(
  ['data'],
  { data: ewayDecisionResponse },
);
responseSchemas['POST /api/v1/consignments/:param/eway/upload-intents'] =
  object(['data'], {
    data: object(['billId', 'signedUploadUrl', 'token', 'bucket', 'status'], {
      billId: uuid,
      signedUploadUrl: { type: 'string', format: 'uri' },
      token: { type: 'string' },
      bucket: { type: 'string' },
      status: { type: 'string', const: 'UPLOAD_PENDING' },
    }),
  });
responseSchemas['POST /api/v1/consignments/:param/eway/:param/complete'] =
  object(['data'], {
    data: object(['billId', 'status'], {
      billId: uuid,
      status: { type: 'string', const: 'PARTY_SUPPLIED' },
      provenance: { type: 'string', const: 'PARTY_SUPPLIED' },
      officiallyVerified: { type: 'boolean' },
    }),
  });
responseSchemas['POST /api/v1/consignments/:param/eway/:param/review'] = object(
  ['data'],
  {
    data: object(['billId', 'status', 'officiallyVerified'], {
      billId: uuid,
      status: { type: 'string', enum: ['MANUALLY_REVIEWED', 'REJECTED'] },
      officiallyVerified: { type: 'boolean' },
    }),
  },
);
responseSchemas['POST /api/v1/consignments/:param/eway/:param/cancel'] = object(
  ['data'],
  {
    data: object(['billId', 'status'], {
      billId: uuid,
      status: { type: 'string', const: 'CANCELLED' },
    }),
  },
);
responseSchemas['GET /api/v1/consignments/:param/eway/:param/download'] =
  object(['data'], {
    data: object(['signedReadUrl', 'expiresInSeconds'], {
      signedReadUrl: { type: 'string', format: 'uri' },
      expiresInSeconds: { type: 'integer' },
    }),
  });
const mappedMarketResponse = structuredClone(
  responseSchemas['GET /api/v1/reference/market-prices'],
);
responseSchemas['GET /api/v1/reference/market-prices/official-modal'] = object(
  [
    'data',
    'source',
    'sourceMode',
    'arrivalDate',
    'page',
    'limit',
    'hasMore',
    'status',
    'notice',
  ],
  {
    data: {
      type: 'array',
      items: object(
        [
          'state',
          'district',
          'market',
          'commodity',
          'arrivalDate',
          'modalPriceInrPerQuintal',
          'source',
          'unit',
        ],
        {
          state: { type: 'string' },
          district: { type: 'string' },
          market: { type: 'string' },
          commodity: { type: 'string' },
          arrivalDate: { type: 'string', format: 'date' },
          modalPriceInrPerQuintal: { type: 'number', exclusiveMinimum: 0 },
          source: { type: 'string', const: 'AGMARKNET_OFFICIAL' },
          unit: { type: 'string', const: 'INR_PER_QUINTAL' },
        },
      ),
    },
    source: { type: 'string', const: 'AGMARKNET_OFFICIAL' },
    sourceMode: { type: 'string', enum: ['LIVE', 'CACHE'] },
    arrivalDate: { type: 'string', format: 'date' },
    page: { type: 'integer', minimum: 1 },
    limit: { type: 'integer', minimum: 1, maximum: 50 },
    hasMore: { type: 'boolean' },
    status: { type: 'string', enum: ['AVAILABLE', 'STALE', 'NO_DATA'] },
    notice: { type: 'string' },
  },
);
mappedMarketResponse.required.push('mapping');
mappedMarketResponse.properties.status.enum.push('UNMAPPED');
mappedMarketResponse.properties.mapping = {
  anyOf: [
    object(
      ['commodityId', 'sourceCommodity', 'sourceVariety', 'state', 'unitCode'],
      {
        commodityId: { type: 'string', format: 'uuid' },
        sourceCommodity: { type: 'string' },
        sourceVariety: nullableString,
        state: { type: 'string' },
        unitCode: { type: 'string', enum: ['KG', 'QUINTAL', 'MT', 'TONNE'] },
      },
    ),
    { type: 'null' },
  ],
};
const mappedItem = mappedMarketResponse.properties.data.items;
mappedItem.required.push(
  'unitCode',
  'minPriceMinorPerUnit',
  'maxPriceMinorPerUnit',
  'modalPriceMinorPerUnit',
  'conversion',
);
mappedItem.properties.unitCode = {
  type: 'string',
  enum: ['KG', 'QUINTAL', 'MT', 'TONNE'],
};
for (const key of [
  'minPriceMinorPerUnit',
  'maxPriceMinorPerUnit',
  'modalPriceMinorPerUnit',
])
  mappedItem.properties[key] = {
    type: 'integer',
    minimum: 1,
    description: 'Rounded paise per selected mass unit',
  };
mappedItem.properties.conversion = {
  type: 'string',
  const: 'INR_PER_QUINTAL_TO_PAISE_PER_UNIT',
};
responseSchemas['PUT /api/v1/businesses/:param/operation-contacts/:param'] =
  responseSchemas['GET /api/v1/businesses/:param/operation-contacts/:param'];
responseSchemas['GET /api/v1/reference/market-prices/mapped'] =
  mappedMarketResponse;
for (const action of [
  'publish',
  'quantity',
  'pause',
  'archive',
  'price',
  'supply-mode',
]) {
  responseSchemas[`POST /api/v1/lots/:param/${action}`] = object(['data'], {
    data: lotResponse,
  });
}
responseSchemas['PUT /api/v1/lots/:param/origin-location'] = object(['data'], {
  data: lotResponse,
});
responseSchemas['PUT /api/v1/lots/:param/pack-size'] = object(['data'], {
  data: lotResponse,
});
responseSchemas['POST /api/v1/rfqs/:param/publish'] = object(['data'], {
  data: rfqResponse,
});
responseSchemas[
  'GET /api/v1/platform/document-reviews/:param/:param'
].properties.data.properties.previewError = {
  type: ['string', 'null'],
  enum: ['STORAGE_UNAVAILABLE', null],
};
responseSchemas[
  'GET /api/v1/platform/document-reviews/:param/:param'
].properties.data.required.push('previewError');
const ownerReviewState = z.toJSONSchema(documentReviewStateSchema.nullable(), {
  target: 'openapi-3.0',
});
delete ownerReviewState.$schema;
for (const shape of [
  responseSchemas['GET /api/v1/documents'].properties.data.items,
  responseSchemas['GET /api/v1/driver/kyc-documents'].properties.data.items,
  responseSchemas['GET /api/v1/drivers/:param/kyc-documents'].properties.data
    .properties.documents.items,
  responseSchemas['GET /api/v1/platform/document-reviews/:param/:param']
    .properties.data,
]) {
  shape.properties.reviewState = ownerReviewState;
  shape.required = [...shape.required, 'reviewState'];
}
responseSchemas[
  'GET /api/v1/drivers/:param/kyc-documents'
].properties.data.properties.simulated = { type: 'boolean', const: false };
const vehicleDocumentDisplay =
  responseSchemas['GET /api/v1/documents'].properties.data.items;
responseSchemas['GET /api/v1/documents/:param'] = object(['data'], {
  data: vehicleDocumentDisplay,
});
responseSchemas['POST /api/v1/vehicles/:param/document-upload-intents'] =
  object(['data'], {
    data: object(
      [
        'documentId',
        'storagePath',
        'signedUploadUrl',
        'token',
        'bucket',
        'status',
        'simulated',
      ],
      {
        documentId: uuid,
        storagePath: { type: 'string' },
        signedUploadUrl: { type: 'string', format: 'uri' },
        token: { type: 'string' },
        bucket: { type: 'string' },
        status: { type: 'string', const: 'UPLOAD_PENDING' },
        simulated: { type: 'boolean', const: true },
      },
    ),
  });
responseSchemas['POST /api/v1/documents/:param/complete'] = object(['data'], {
  data: {
    ...vehicleDocumentDisplay,
    required: [...vehicleDocumentDisplay.required, 'notice'],
    properties: {
      ...vehicleDocumentDisplay.properties,
      notice: { type: 'string' },
    },
  },
});
responseSchemas['GET /api/v1/documents/:param/download'] = object(['data'], {
  data: object(['documentId', 'signedReadUrl', 'expiresInSeconds'], {
    documentId: uuid,
    signedReadUrl: { type: 'string', format: 'uri' },
    expiresInSeconds: { type: 'integer', const: 300 },
  }),
});
responseSchemas['PATCH /api/v1/documents/:param/verification'] = object(
  ['data'],
  {
    data: {
      ...vehicleDocumentDisplay,
      required: [
        ...vehicleDocumentDisplay.required,
        'vehicleVerificationStatus',
        'missingDocuments',
        'notice',
      ],
      properties: {
        ...vehicleDocumentDisplay.properties,
        vehicleVerificationStatus: { type: 'string' },
        missingDocuments: { type: 'array', items: { type: 'string' } },
        notice: { type: 'string' },
      },
    },
  },
);
// Reduced two-order active-trip pilot; opaque addresses retain booked snapshot fields.
const poolRoadLeg = object(
  [
    'distanceM',
    'durationSeconds',
    'provider',
    'profile',
    'observedAt',
    'truckSafe',
  ],
  {
    sequence: { type: 'integer' },
    distanceM: { type: 'integer', minimum: 0 },
    durationSeconds: { type: 'integer', minimum: 0 },
    provider: { type: 'string', enum: ['GEOAPIFY', 'OPENROUTESERVICE'] },
    profile: { type: 'string', enum: ['drive', 'driving-car'] },
    observedAt: dateTime,
    truckSafe: { const: false },
    geometry: { type: 'object', additionalProperties: true },
  },
);
const poolStop = object(
  [
    'id',
    'sequence',
    'kind',
    'address',
    'completed',
    'pickupConsignmentIds',
    'dropConsignmentIds',
  ],
  {
    id: uuid,
    sequence: { type: 'integer' },
    kind: { type: 'string', enum: ['PICKUP', 'DROP', 'WAYPOINT'] },
    address: { type: 'object', additionalProperties: true },
    completed: { type: 'boolean' },
    pickupConsignmentIds: { type: 'array', items: uuid },
    dropConsignmentIds: { type: 'array', items: uuid },
    partialDropConsignmentIds: { type: 'array', items: uuid },
    splitDropId: uuid,
    splitDrop: splitAllocationView,
    onboardBeforeConsignmentIds: { type: 'array', items: uuid },
    onboardAfterConsignmentIds: { type: 'array', items: uuid },
  },
);
responseSchemas['GET /api/v1/fleet/pooling/trips/:param/progress'] =
  runtimeInputSchema(fleetTripProgressReadSchema);
const pooledRoutingCapabilitiesResponse = object(
  [
    'truckRoutingApplied',
    'vehicleDimensionsApplied',
    'truckSafe',
    'operatorRoadAccessReviewRequired',
    'restrictionCoverage',
    'supportedProfiles',
  ],
  {
    truckRoutingApplied: { const: false },
    vehicleDimensionsApplied: { const: false },
    truckSafe: { const: false },
    operatorRoadAccessReviewRequired: { const: true },
    restrictionCoverage: { const: 'PASSENGER_CAR_PROFILE' },
    supportedProfiles: {
      type: 'array',
      items: object(['provider', 'profile'], {
        provider: { type: 'string' },
        profile: { type: 'string' },
      }),
    },
  },
);
responseSchemas['GET /api/v1/fleet/pooling/trips/:param'] = object(['data'], {
  data: object(['tripId', 'consignments', 'route'], {
    tripId: uuid,
    route: object(
      [
        'tripVersion',
        'tripStatus',
        'completedStopCount',
        'currentStopLocked',
        'pendingStops',
        'routingCapabilities',
      ],
      {
        tripVersion: { type: 'integer' },
        tripStatus: { type: 'string' },
        completedStopCount: { type: 'integer' },
        currentStopLocked: { type: 'boolean' },
        pendingStops: {
          type: 'array',
          items: object(
            [
              'id',
              'sequence',
              'kind',
              'label',
              'cargoRefs',
              'splitDropId',
              'locked',
            ],
            {
              id: uuid,
              sequence: { type: 'integer' },
              kind: { type: 'string', enum: ['PICKUP', 'DROP', 'WAYPOINT'] },
              label: { type: 'string' },
              cargoRefs: { type: 'array', items: { type: 'string' } },
              splitDropId: { anyOf: [uuid, { type: 'null' }] },
              locked: { type: 'boolean' },
            },
          ),
        },
        routingCapabilities: pooledRoutingCapabilitiesResponse,
      },
    ),
    consignments: {
      type: 'array',
      items: object(
        [
          'consignment_id',
          'public_ref',
          'status',
          'is_cargo_ready',
          'request_id',
          'unpicked',
        ],
        {
          consignment_id: uuid,
          public_ref: { type: 'string' },
          status: { type: 'string' },
          is_cargo_ready: { type: 'boolean' },
          request_id: uuid,
          unpicked: { type: 'boolean' },
        },
      ),
    },
  }),
});
const finalPinReceiptResponse = object(['data'], {
  data: object(
    [
      'tripId',
      'consignmentId',
      'tripStatus',
      'consignmentStatus',
      'status',
      'codeVerified',
      'buyerSignoffRequired',
      'proofOfDeliveryId',
      'receiptId',
      'receivedAt',
      'replayed',
    ],
    {
      tripId: uuid,
      consignmentId: uuid,
      tripStatus: {
        type: 'string',
        enum: ['IN_PROGRESS', 'DELIVERY_PENDING_CONFIRMATION', 'DELIVERED'],
      },
      consignmentStatus: { const: 'DELIVERED' },
      status: { const: 'DELIVERED' },
      codeVerified: { const: true },
      buyerSignoffRequired: { const: false },
      proofOfDeliveryId: uuid,
      receiptId: uuid,
      receivedAt: { type: 'string', format: 'date-time' },
      replayed: { type: 'boolean' },
    },
  ),
});
for (const key of [
  'POST /api/v1/driver/trips/:param/verify-delivery-otp',
  'POST /api/v1/driver/trips/:param/consignments/:param/verify-delivery-otp',
])
  responseSchemas[key] = finalPinReceiptResponse;
for (const key of [
  'POST /api/v1/trips/:param/confirm-delivery',
  'POST /api/v1/trips/:param/consignments/:param/confirm-delivery',
])
  responseSchemas[key] = object(['data'], {
    data: object(
      [
        'tripId',
        'consignmentId',
        'status',
        'tripStatus',
        'consignmentStatus',
        'buyerSignoffRequired',
      ],
      {
        tripId: uuid,
        consignmentId: uuid,
        status: { const: 'DELIVERED' },
        consignmentStatus: { const: 'DELIVERED' },
        tripStatus: {
          type: 'string',
          enum: ['IN_PROGRESS', 'DELIVERY_PENDING_CONFIRMATION', 'DELIVERED'],
        },
        buyerSignoffRequired: { const: false },
      },
    ),
  });
const pickupProximityResponse = object(
  [
    'radiusM',
    'metric',
    'truckDistanceM',
    'remainingRouteDistanceM',
    'withinRange',
    'routeGeometryStatus',
    'status',
  ],
  {
    radiusM: { type: 'number', minimum: 1000 },
    metric: { const: 'WGS84_GEODESIC_TO_TRUCK_OR_REMAINING_ROAD_V1' },
    truckDistanceM: { type: ['number', 'null'] },
    remainingRouteDistanceM: { type: ['number', 'null'] },
    withinRange: { type: 'boolean' },
    routeGeometryStatus: {
      type: 'string',
      enum: ['COMPLETE', 'PARTIAL', 'UNAVAILABLE'],
    },
    status: {
      type: 'string',
      enum: ['WITHIN_RANGE', 'OUTSIDE_RANGE', 'UNAVAILABLE'],
    },
  },
);
responseSchemas['GET /api/v1/fleet/pooling/invitations'] = object(['data'], {
  data: object(['invitations', 'hasMore', 'nextOffset', 'outcomes', 'notice'], {
    invitations: {
      type: 'array',
      items: object(
        [
          'id',
          'request_id',
          'trip_id',
          'trip_ref',
          'registration_number',
          'cargo_ref',
          'extra_distance_m',
          'extra_duration_seconds',
          'approach_distance_m',
          'remaining_weight_kg',
          'remaining_volume_m3',
          'qualified_at',
          'expires_at',
        ],
        {
          id: uuid,
          request_id: uuid,
          trip_id: uuid,
          trip_ref: { type: 'string' },
          registration_number: { type: 'string' },
          cargo_ref: { type: 'string' },
          pickup_city: { type: ['string', 'null'] },
          delivery_city: { type: ['string', 'null'] },
          is_cargo_ready: { type: 'boolean' },
          extra_distance_m: { type: 'string', pattern: '^[0-9]+$' },
          extra_duration_seconds: { type: 'string', pattern: '^[0-9]+$' },
          approach_distance_m: { type: 'string', pattern: '^[0-9]+$' },
          remaining_weight_kg: { type: 'string' },
          remaining_volume_m3: { type: 'string' },
          qualified_at: { type: 'string', format: 'date-time' },
          expires_at: { type: 'string', format: 'date-time' },
        },
      ),
    },
    hasMore: { type: 'boolean' },
    nextOffset: { type: ['integer', 'null'], minimum: 0 },
    outcomes: {
      type: 'array',
      items: object(['outcome', 'count'], {
        outcome: { type: 'string' },
        count: { type: 'integer', minimum: 0 },
      }),
    },
    notice: { type: 'string' },
  }),
});
responseSchemas['GET /api/v1/fleet/pooling'] = object(['data'], {
  data: object(['trips', 'requests', 'scope', 'pickupSearch'], {
    trips: {
      type: 'array',
      items: object(
        [
          'id',
          'public_ref',
          'version',
          'vehicle_id',
          'registration_number',
          'driver_name',
          'accepting_pool_loads',
          'gpsReady',
          'gpsCapturedAt',
        ],
        {
          id: uuid,
          public_ref: { type: 'string' },
          version: { type: 'integer' },
          vehicle_id: uuid,
          registration_number: { type: 'string' },
          driver_name: { type: 'string' },
          accepting_pool_loads: { type: 'boolean' },
          planningEligible: { type: 'boolean' },
          blocker: {
            anyOf: [
              { type: 'null' },
              object(['code', 'responsibleRole'], {
                code: { type: 'string' },
                responsibleRole: { type: 'string' },
              }),
            ],
          },
          gpsReady: { type: 'boolean' },
          gpsCapturedAt: { anyOf: [dateTime, { type: 'null' }] },
          gpsAccuracyM: { type: ['number', 'null'] },
          gpsAgeSeconds: { type: ['integer', 'null'] },
        },
      ),
    },
    requests: {
      type: 'array',
      items: object(
        [
          'id',
          'public_ref',
          'consignment_id',
          'version',
          'origin',
          'destination',
          'weight_kg',
          'volume_m3',
          'hidden',
        ],
        {
          id: uuid,
          public_ref: { type: 'string' },
          consignment_id: uuid,
          version: { type: 'integer' },
          origin: { type: 'object', additionalProperties: true },
          destination: { type: 'object', additionalProperties: true },
          weight_kg: { type: ['string', 'null'] },
          volume_m3: { type: ['string', 'null'] },
          hidden: { type: 'boolean' },
          planningEligible: { type: 'boolean' },
          pickupProximity: {
            anyOf: [pickupProximityResponse, { type: 'null' }],
          },
          pickupReady: { type: 'boolean' },
          pickupState: { type: 'string' },
          target_pickup_at: { anyOf: [dateTime, { type: 'null' }] },
          pickup_timing_source: {
            type: 'string',
            enum: [
              'LEGACY_UNSPECIFIED',
              'UNSCHEDULED',
              'LISTING_LEAD_TIME',
              'AGREED_WINDOW',
            ],
          },
          blocker: {
            anyOf: [
              { type: 'null' },
              object(['code', 'responsibleRole'], {
                code: { type: 'string' },
                responsibleRole: { type: 'string' },
              }),
            ],
          },
        },
      ),
    },
    pickupSearch: object(
      [
        'radiusM',
        'metric',
        'tripId',
        'status',
        'routeGeometryStatus',
        'gpsMaximumAccuracyM',
        'gpsMaximumAgeSeconds',
      ],
      {
        radiusM: { type: 'number' },
        metric: { const: 'WGS84_GEODESIC_TO_TRUCK_OR_REMAINING_ROAD_V1' },
        tripId: { type: ['string', 'null'], format: 'uuid' },
        status: {
          type: 'string',
          enum: [
            'SELECT_TRIP_REQUIRED',
            'FRESH_LOCATION_REQUIRED',
            'READY',
            'PARTIAL_ROUTE',
          ],
        },
        routeGeometryStatus: {
          type: 'string',
          enum: ['COMPLETE', 'PARTIAL', 'UNAVAILABLE'],
        },
        gpsMaximumAccuracyM: { const: 200 },
        gpsMaximumAgeSeconds: { const: 600 },
      },
    ),
    scope: { const: 'REMAINING_ROUTE_V2' },
    pagination: object(
      [
        'limit',
        'tripHasMore',
        'requestHasMore',
        'nextTripOffset',
        'nextRequestOffset',
      ],
      {
        limit: { type: 'integer' },
        tripHasMore: { type: 'boolean' },
        requestHasMore: { type: 'boolean' },
        nextTripOffset: { type: ['integer', 'null'] },
        nextRequestOffset: { type: ['integer', 'null'] },
      },
    ),
    exactRequest: {
      anyOf: [
        { type: 'null' },
        object(['requestId', 'found'], {
          requestId: uuid,
          found: { type: 'boolean' },
        }),
      ],
    },
  }),
});
responseSchemas['POST /api/v1/fleet/pooling/preview'] = object(['data'], {
  data: object(
    [
      'previewId',
      'tripId',
      'requestId',
      'tripVersion',
      'cargoVersion',
      'freightEstimateId',
      'freightAmountMinor',
      'capacity',
      'stops',
      'legs',
      'remainingLegs',
      'dropIds',
      'distanceM',
      'durationSeconds',
      'extraDistanceM',
      'extraDurationSeconds',
      'legCargo',
      'truckSafe',
      'notice',
      'deliveryEstimates',
      'calculationPolicy',
    ],
    {
      pendingStopIds: { type: ['array', 'null'], items: uuid },
      routingCapabilities: pooledRoutingCapabilitiesResponse,
      operation: { type: 'string', enum: ['ADD', 'REMOVE', 'REPLAN'] },
      preservedStopCount: { type: 'integer' },
      preservedLegCount: { type: 'integer' },
      readinessUncertain: { type: 'boolean' },
      policyVersion: { const: 'REMAINING_ROUTE_V2' },
      previewId: uuid,
      tripId: uuid,
      requestId: uuid,
      tripVersion: { type: 'integer' },
      cargoVersion: { type: 'integer' },
      freightEstimateId: uuid,
      freightAmountMinor: moneyResponse,
      tripFreightAmountMinor: moneyResponse,
      pickupProximity: { anyOf: [pickupProximityResponse, { type: 'null' }] },
      capacity: object(
        [
          'weightKg',
          'volumeM3',
          'remainingWeightKg',
          'remainingVolumeM3',
          'physicalFitReviewRequired',
        ],
        {
          weightKg: { type: 'number' },
          volumeM3: { type: 'number' },
          packageEquivalent: { type: ['number', 'null'] },
          remainingWeightKg: { type: 'number' },
          remainingVolumeM3: { type: 'number' },
          physicalFitReviewRequired: { const: true },
        },
      ),
      stops: {
        type: 'array',
        items: object(['id', 'kind', 'address'], {
          id: uuid,
          kind: { type: 'string', enum: ['PICKUP', 'DROP', 'WAYPOINT'] },
          address: { type: 'object', additionalProperties: true },
        }),
      },
      legs: { type: 'array', items: poolRoadLeg },
      remainingLegs: { type: 'array', items: poolRoadLeg },
      dropIds: { type: 'array', items: uuid },
      distanceM: { type: 'integer' },
      durationSeconds: { type: 'integer' },
      extraDistanceM: { type: 'integer' },
      extraDurationSeconds: { type: 'integer' },
      legCargo: { type: 'array', items: { type: 'array', items: uuid } },
      truckSafe: { const: false },
      notice: { type: 'string' },
      deliveryEstimates: {
        type: 'array',
        items: object(
          [
            'consignmentId',
            'estimatedDeliveryAt',
            'destinationCity',
            'isExistingLoad',
          ],
          {
            consignmentId: uuid,
            estimatedDeliveryAt: dateTime,
            destinationCity: { type: 'string' },
            isExistingLoad: { type: 'boolean' },
            conditionalOnReadiness: { type: 'boolean' },
          },
        ),
      },
      calculationPolicy: object(
        ['version', 'serviceMinutesPerStop', 'travelBufferBp'],
        {
          version: { const: 'REMAINING_ROUTE_V2' },
          serviceMinutesPerStop: { type: 'integer' },
          travelBufferBp: { type: 'integer' },
        },
      ),
    },
  ),
});
responseSchemas['POST /api/v1/fleet/pooling/claim'] = object(['data'], {
  data: object(
    [
      'tripId',
      'consignmentId',
      'tripVersion',
      'assignmentId',
      'notificationStatus',
    ],
    {
      tripId: uuid,
      consignmentId: uuid,
      tripVersion: { type: 'integer' },
      assignmentId: uuid,
      notificationStatus: { const: 'QUEUED' },
      operation: { type: 'string', enum: ['ADD', 'REMOVE', 'REPLAN'] },
    },
  ),
});
responseSchemas['PUT /api/v1/fleet/vehicles/:param/pooling'] = object(
  ['data'],
  {
    data: object(['id', 'accepting_pool_loads'], {
      id: uuid,
      accepting_pool_loads: { type: 'boolean' },
    }),
  },
);
responseSchemas['PUT /api/v1/fleet/pooling/:param/visibility'] = object(
  ['data'],
  {
    data: object(['requestId', 'hidden'], {
      requestId: uuid,
      hidden: { type: 'boolean' },
    }),
  },
);
responseSchemas['GET /api/v1/driver/trips/:param/pool-execution'] = object(
  ['data'],
  {
    data: {
      anyOf: [
        { type: 'null' },
        object(
          [
            'tripVersion',
            'tripStatus',
            'stops',
            'nextStop',
            'consignments',
            'executionState',
            'legs',
            'revision',
          ],
          {
            waiting: { type: 'boolean' },
            tripVersion: { type: 'integer' },
            tripStatus: { type: 'string' },
            stops: { type: 'array', items: poolStop },
            nextStop: { anyOf: [poolStop, { type: 'null' }] },
            consignments: {
              type: 'array',
              items: object(
                [
                  'id',
                  'public_ref',
                  'status',
                  'deliveryEvidenceId',
                  'receiptReady',
                  'receiptVerifiedAt',
                ],
                {
                  id: uuid,
                  public_ref: { type: 'string' },
                  status: { type: 'string' },
                  is_cargo_ready: { type: 'boolean' },
                  pickupState: { type: 'string' },
                  pickupCodeVerified: { type: 'boolean' },
                  pickupItemVariance: { type: 'boolean' },
                  pickupLoadStatus: { type: ['string', 'null'] },
                  pickupEvidenceSaved: { type: 'boolean' },
                  target_pickup_at: { anyOf: [dateTime, { type: 'null' }] },
                  pickup_timing_source: {
                    type: 'string',
                    enum: [
                      'LEGACY_UNSPECIFIED',
                      'UNSCHEDULED',
                      'LISTING_LEAD_TIME',
                      'AGREED_WINDOW',
                    ],
                  },
                  estimatedDeliveryConditional: { type: 'boolean' },
                  arrivedAt: { anyOf: [dateTime, { type: 'null' }] },
                  deliveryEvidenceId: { anyOf: [uuid, { type: 'null' }] },
                  receiptReady: { type: 'boolean' },
                  receiptVerifiedAt: {
                    type: ['string', 'null'],
                    format: 'date-time',
                  },
                },
              ),
            },
            executionState: { const: 'STOP_LEVEL' },
            legs: {
              type: 'array',
              items: { type: 'object', additionalProperties: true },
            },
            revision: object(['trip_version', 'created_at'], {
              trip_version: { type: 'integer' },
              created_at: dateTime,
            }),
          },
        ),
      ],
    },
  },
);
responseSchemas['POST /api/v1/driver/trips/:param/pool-stops/:param/complete'] =
  object(['data'], {
    data: object(
      [
        'tripId',
        'stopId',
        'consignmentId',
        'tripStatus',
        'tripVersion',
        'buyerSignoffRequired',
      ],
      {
        tripId: uuid,
        stopId: uuid,
        consignmentId: uuid,
        tripStatus: { type: 'string' },
        tripVersion: { type: 'integer' },
        buyerSignoffRequired: { type: 'boolean' },
        splitDropId: uuid,
        final: { type: 'boolean' },
      },
    ),
  });
responseSchemas['GET /api/v1/consignments/:param/split-plan'] =
  runtimeInputSchema(splitPlanReadSchema);
responseSchemas['PUT /api/v1/consignments/:param/split-plan'] =
  runtimeInputSchema(
    z.object({
      data: z.object({
        plan: splitPlanViewSchema,
        freightReapprovalRequired: z.literal(true),
      }),
    }),
  );
responseSchemas['DELETE /api/v1/consignments/:param/split-plan'] =
  runtimeInputSchema(
    z.object({
      data: z.object({
        consignmentId: z.uuid(),
        plan: z.null(),
        freightReapprovalRequired: z.literal(true),
      }),
    }),
  );
responseSchemas[
  'GET /api/v1/trips/:param/consignments/:param/split-execution'
] = runtimeInputSchema(splitExecutionReadSchema);
responseSchemas[
  'POST /api/v1/driver/trips/:param/split-drops/:param/measurement'
] = runtimeInputSchema(splitMeasurementResultSchema);
responseSchemas['POST /api/v1/trips/:param/split-drops/:param/receipt-code'] =
  runtimeInputSchema(splitReceiptCodeResultSchema);
responseSchemas[
  'POST /api/v1/driver/trips/:param/split-drops/:param/verify-receipt'
] = runtimeInputSchema(splitReceiptResultSchema);
responseSchemas[
  'POST /api/v1/trips/:param/consignments/:param/split-reconciliation'
] = runtimeInputSchema(splitReconciliationResultSchema);
responseSchemas['GET /api/v1/trips/:param/split-drops/:param/proofs'] =
  runtimeInputSchema(splitProofsResultSchema);
const nonJsonResponses = {
  'GET /api/v1/trips/:param/consignments/:param/document-packet/pdf': {
    mediaType: 'application/pdf',
    description:
      'Authorized single-consignment packet with status cover, drafts and VT proofs',
  },
  'GET /api/auth/turnstile-challenge': {
    mediaType: 'text/html',
    description: 'Native WebView Turnstile sign-in challenge',
    schema: { type: 'string' },
  },
  'GET /api/v1/consignments/:param/qr.svg': {
    mediaType: 'image/svg+xml',
    description: 'Consignment QR SVG',
  },
  'GET /api/v1/orders/:param/invoice-drafts/:param/pdf': {
    mediaType: 'application/pdf',
    description: 'Unverified draft invoice PDF',
  },
  'GET /api/v1/trips/:param/consignments/:param/epod/:param/pdf': {
    mediaType: 'application/pdf',
    description: 'Versioned VT buyer-confirmed delivery proof PDF',
  },
  'GET /api/v1/trips/:param/document-packet/pdf': {
    mediaType: 'application/pdf',
    description:
      'Authorized trip packet with status cover, drafts and VT proofs',
  },
  'GET /api/v1/orders/:param/invoice-drafts/:param/html': {
    mediaType: 'text/html',
    description: 'Unverified draft invoice HTML',
    schema: { type: 'string' },
  },
  'GET /api/v1/notifications/stream': {
    mediaType: 'text/event-stream',
    description:
      'Bounded 20-second SSE stream; reconnect with the last event id',
    schema: { type: 'string' },
  },
  'GET /reference': {
    mediaType: 'text/html',
    description: 'Scalar API reference',
  },
};
const noContentResponses = new Set([
  'DELETE /api/v1/packing/profiles/:param',
  'DELETE /api/v1/driver/push-devices/:param',
  'DELETE /api/v1/fleet/corridors/:param',
]);
const mixedStatusResponses = new Set([
  'POST /api/v1/offers/:param/convert-to-order',
  'POST /api/v1/rfqs/:param/convert-to-order',
  'POST /api/v1/transport-requests',
  'POST /api/v1/transport-requests/:param/accept',
]);
responseSchemas['GET /api/v1/platform/eway'] = runtimeInputSchema(
  ewayQueueResultSchema,
);
responseSchemas['GET /api/v1/platform/eway/:param'] = runtimeInputSchema(
  ewayDetailResultSchema,
);
responseSchemas['GET /api/v1/platform/ratings'] = runtimeInputSchema(
  ratingQueueResultSchema,
);
responseSchemas['GET /api/v1/platform/ratings/:param'] = runtimeInputSchema(
  ratingDetailResultSchema,
);
responseSchemas['GET /api/v1/platform/operations'] = runtimeInputSchema(
  operationsQueueResultSchema,
);
responseSchemas['GET /api/v1/platform/records'] = runtimeInputSchema(
  recordQueueResultSchema,
);
responseSchemas['GET /api/v1/platform/records/:param/:param'] =
  runtimeInputSchema(recordWorkspaceResultSchema);
responseSchemas['POST /api/v1/platform/eway/:param/:param/review'] =
  responseSchemas['POST /api/v1/consignments/:param/eway/:param/review'];
responseSchemas['POST /api/v1/platform/ratings/:param/moderation'] =
  responseSchemas['PATCH /api/v1/reviews/:param/moderation'];
const shapeToCanonical = new Map();
const operationIds = new Set();
let missingDescriptions = 0;
const missingRequestSchemas = [];
const missingResponseSchemas = [];
for (const route of routes.sort(
  (a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method),
)) {
  const shape = route.path.replace(/:[^/]+/g, ':param');
  const canonical = shapeToCanonical.get(shape) ?? route.path;
  shapeToCanonical.set(shape, canonical);
  const path = canonical.replace(/:([^/]+)/g, '{$1}');
  const doc = documented.get(
    `${route.method} ${route.path.replace(/^\/api\/v1/, '').replace(/:[^/]+/g, ':param')}`,
  );
  if (!doc && route.path.startsWith('/api/v1')) missingDescriptions += 1;
  const method = route.method.toLowerCase();
  const baseId = `${method}_${canonical.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
  let operationId = baseId;
  for (let n = 2; operationIds.has(operationId); n++)
    operationId = `${baseId}_${n}`;
  operationIds.add(operationId);
  const parameters = [...canonical.matchAll(/:([^/]+)/g)].map((match) => ({
    name: match[1],
    in: 'path',
    required: true,
    schema:
      match[1] === 'kind' &&
      (canonical.startsWith('/api/v1/platform/verifications/') ||
        canonical.startsWith('/api/v1/verification-feedback/'))
        ? { type: 'string', enum: ['DRIVER', 'VEHICLE'] }
        : match[1] === 'kind' &&
            canonical.startsWith('/api/v1/platform/document-reviews/')
          ? { type: 'string', enum: ['DRIVER_ASSET', 'VEHICLE_DOCUMENT'] }
          : shape === '/api/v1/reference/pins/:param'
            ? { type: 'string', pattern: '^[0-9]{6}$' }
            : canonical.startsWith('/api/v1/platform/cases/') &&
                match[1] === 'kind'
              ? { type: 'string', enum: ['SUPPORT', 'DISPUTE', 'INCIDENT'] }
              : { type: 'string', format: 'uuid' },
  }));
  if (
    route.method === 'GET' &&
    shape === '/api/v1/drivers/:param/kyc-documents'
  )
    parameters.push({
      name: 'metadataOnly',
      in: 'query',
      required: false,
      schema: { type: 'string', enum: ['true', 'false'] },
      description:
        'Return current decision metadata without issuing private signed links.',
    });
  if (
    route.method === 'GET' &&
    [
      '/api/v1/platform/eway',
      '/api/v1/platform/ratings',
      '/api/v1/platform/operations',
      '/api/v1/platform/document-review-queue',
      '/api/v1/platform/verifications',
    ].includes(shape)
  )
    parameters.push({
      name: 'status',
      in: 'query',
      required: false,
      schema: { type: 'string' },
      description: 'Bounded endpoint-specific status filter; see reference.',
    });
  if (
    route.method === 'GET' &&
    [
      '/api/v1/platform/eway',
      '/api/v1/platform/ratings',
      '/api/v1/platform/operations',
      '/api/v1/platform/records',
    ].includes(shape)
  )
    parameters.push(
      {
        name: 'offset',
        in: 'query',
        schema: { type: 'integer', minimum: 0, maximum: 10000 },
      },
      {
        name: 'limit',
        in: 'query',
        schema: { type: 'integer', minimum: 1, maximum: 50 },
      },
    );
  if (
    route.method === 'GET' &&
    ['/api/v1/feedback', '/api/v1/platform/feedback'].includes(shape)
  ) {
    const query = runtimeInputSchema(feedbackList);
    for (const [name, schema] of Object.entries(query.properties))
      parameters.push({ name, in: 'query', required: false, schema });
  }
  if (shape === '/api/v1/platform/records')
    parameters.push(
      {
        name: 'type',
        in: 'query',
        required: true,
        schema: {
          type: 'string',
          enum: ['business', 'order', 'consignment', 'trip'],
        },
      },
      {
        name: 'q',
        in: 'query',
        required: true,
        schema: { type: 'string', minLength: 2, maxLength: 100 },
      },
    );
  if (shape === '/api/v1/platform/operations')
    parameters.push({
      name: 'type',
      in: 'query',
      schema: { type: 'string', enum: ['JOBS', 'OUTBOX'] },
    });
  if (route.method === 'GET' && shape === '/api/v1/platform/verifications')
    parameters.push(
      {
        name: 'search',
        in: 'query',
        required: false,
        schema: { type: 'string', maxLength: 100 },
        description:
          'Case-insensitive literal substring across registration/Driver name, public reference and business. Applied before pagination; newest registrations first.',
      },
      {
        name: 'kind',
        in: 'query',
        required: false,
        schema: { type: 'string', enum: ['DRIVER', 'VEHICLE'] },
      },
      {
        name: 'limit',
        in: 'query',
        required: false,
        schema: { type: 'integer', minimum: 1, maximum: 50, default: 25 },
      },
      {
        name: 'offset',
        in: 'query',
        required: false,
        schema: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
      },
    );
  if (
    route.method === 'POST' &&
    shape === '/api/v1/platform/verifications/:param/:param'
  )
    parameters.push({
      name: 'Idempotency-Key',
      in: 'header',
      required: true,
      schema: uuid,
    });
  if (
    (route.method === 'GET' && shape.startsWith('/api/v1/fleet/corridors')) ||
    (route.method === 'DELETE' && shape === '/api/v1/fleet/corridors/:param')
  )
    parameters.push({
      name: 'businessId',
      in: 'query',
      required: true,
      schema: uuid,
    });
  if (route.method === 'DELETE' && shape === '/api/v1/fleet/corridors/:param')
    parameters.push({
      name: 'expectedVersion',
      in: 'query',
      required: true,
      schema: { type: 'integer', minimum: 1 },
    });
  if (
    route.method === 'GET' &&
    ['/api/v1/orders', '/api/v1/orders/:param'].includes(shape)
  )
    parameters.push({
      name: 'businessId',
      in: 'query',
      required: false,
      schema: uuid,
    });
  if (shape === '/api/v1/orders/negotiated-checkout') {
    for (const name of ['buyerBusinessId', 'agreementId'])
      parameters.push({ name, in: 'query', required: true, schema: uuid });
  }
  if (
    route.method === 'GET' &&
    shape === '/api/v1/consignments/:param/bank-instructions'
  )
    parameters.push({
      name: 'businessId',
      in: 'query',
      required: false,
      schema: uuid,
    });
  if (shape === '/api/v1/platform/cases') {
    for (const [name, schema] of [
      ['kind', { type: 'string', enum: ['SUPPORT', 'DISPUTE', 'INCIDENT'] }],
      ['status', { type: 'string', maxLength: 40 }],
      ['businessId', uuid],
      ['olderThanHours', { type: 'integer', minimum: 1, maximum: 720 }],
      ['offset', { type: 'integer', minimum: 0, maximum: 10000, default: 0 }],
      ['limit', { type: 'integer', minimum: 1, maximum: 50, default: 25 }],
    ])
      parameters.push({ name, in: 'query', required: false, schema });
  }
  if (shape === '/api/v1/platform/lookup') {
    parameters.push({
      name: 'type',
      in: 'query',
      required: true,
      schema: { type: 'string', enum: ['business', 'order', 'trip'] },
    });
    parameters.push({
      name: 'ref',
      in: 'query',
      required: true,
      schema: { type: 'string', minLength: 3, maxLength: 100 },
    });
  }
  if (shape === '/api/v1/platform/audit')
    parameters.push({
      name: 'offset',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
    });
  if (shape === '/api/v1/platform/staff' && route.method === 'GET')
    parameters.push({
      name: 'email',
      in: 'query',
      required: false,
      schema: email,
    });
  if (shape === '/api/v1/fleet/pooling/invitations' && route.method === 'GET')
    parameters.push({
      name: 'offset',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
    });
  if (shape === '/api/v1/fleet/pooling' && route.method === 'GET') {
    for (const name of ['requestId', 'tripId', 'searchTripId'])
      parameters.push({
        name,
        in: 'query',
        required: false,
        schema: uuid,
        description:
          'Exact selected identity, independent of discovery pagination.',
      });
    parameters.push({
      name: 'limit',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
    });
    for (const name of ['tripOffset', 'requestOffset'])
      parameters.push({
        name,
        in: 'query',
        required: false,
        schema: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
      });
  }
  if (shape === '/api/v1/reference/geocode')
    parameters.push({
      name: 'q',
      in: 'query',
      required: true,
      schema: { type: 'string', minLength: 4, maxLength: 160 },
    });
  if (shape === '/api/v1/reference/reverse-geocode') {
    parameters.push({
      name: 'latitude',
      in: 'query',
      required: true,
      schema: { type: 'number', minimum: 5, maximum: 39 },
    });
    parameters.push({
      name: 'longitude',
      in: 'query',
      required: true,
      schema: { type: 'number', minimum: 67, maximum: 99 },
    });
  }
  if (route.method === 'GET' && shape === '/api/v1/lots') {
    parameters.push({
      name: 'q',
      in: 'query',
      required: false,
      schema: { type: 'string', minLength: 1, maxLength: 100 },
    });
    parameters.push({
      name: 'sellerBusinessId',
      in: 'query',
      required: false,
      schema: uuid,
    });
    parameters.push({
      name: 'commodityId',
      in: 'query',
      required: false,
      schema: uuid,
    });
    parameters.push({
      name: 'categoryId',
      in: 'query',
      required: false,
      schema: uuid,
    });
    parameters.push({
      name: 'categoryName',
      in: 'query',
      required: false,
      schema: { type: 'string', minLength: 2, maxLength: 120 },
    });
    parameters.push({
      name: 'subcategoryName',
      in: 'query',
      required: false,
      schema: { type: 'string', minLength: 2, maxLength: 120 },
    });
    parameters.push({
      name: 'commodityName',
      in: 'query',
      required: false,
      schema: { type: 'string', minLength: 1, maxLength: 160 },
    });
    parameters.push({
      name: 'unitCode',
      in: 'query',
      required: false,
      schema: {
        type: 'string',
        enum: [
          'KG',
          'TONNE',
          'MT',
          'QUINTAL',
          'LITRE',
          'PIECE',
          'BAG',
          'BOX',
          'CARTON',
        ],
      },
    });
    parameters.push({
      name: 'minPriceMinor',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
    });
    parameters.push({
      name: 'maxPriceMinor',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
    });
    parameters.push({
      name: 'page',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 1000, default: 1 },
    });
    parameters.push({
      name: 'limit',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    });
  }
  if (shape === '/api/v1/reference/market-prices') {
    parameters.push({
      name: 'commodity',
      in: 'query',
      required: true,
      schema: { type: 'string', minLength: 2, maxLength: 80 },
    });
    parameters.push({
      name: 'state',
      in: 'query',
      required: false,
      schema: { type: 'string', minLength: 2, maxLength: 80 },
    });
    parameters.push({
      name: 'offset',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
    });
    parameters.push({
      name: 'limit',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 99, default: 50 },
    });
  }
  if (shape === '/api/v1/reference/market-prices/official-modal') {
    parameters.push({
      name: 'commodity',
      in: 'query',
      required: true,
      schema: { type: 'string', minLength: 2, maxLength: 80 },
    });
    parameters.push({
      name: 'state',
      in: 'query',
      required: false,
      schema: { type: 'string', minLength: 2, maxLength: 80 },
    });
    parameters.push({
      name: 'arrivalDate',
      in: 'query',
      required: true,
      schema: { type: 'string', format: 'date' },
    });
    parameters.push({
      name: 'page',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 100, default: 1 },
    });
    parameters.push({
      name: 'limit',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 50, default: 50 },
    });
  }
  if (shape === '/api/v1/reference/market-prices/mapped') {
    parameters.push({
      name: 'commodityId',
      in: 'query',
      required: true,
      schema: { type: 'string', format: 'uuid' },
    });
    parameters.push({
      name: 'state',
      in: 'query',
      required: false,
      schema: { type: 'string', maxLength: 80, default: '' },
    });
    parameters.push({
      name: 'unitCode',
      in: 'query',
      required: true,
      schema: { type: 'string', enum: ['KG', 'QUINTAL', 'MT', 'TONNE'] },
    });
    parameters.push({
      name: 'offset',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
    });
    parameters.push({
      name: 'limit',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 99, default: 50 },
    });
  }
  if (shape === '/api/v1/realtime/token')
    parameters.push({
      name: 'topic',
      in: 'query',
      required: true,
      schema: realtimeTopicParameterSchema,
    });
  if (
    route.method === 'GET' &&
    [
      '/api/v1/notifications',
      '/api/v1/fleet-businesses/:param/notifications',
    ].includes(shape)
  ) {
    parameters.push({
      name: 'cursor',
      in: 'query',
      required: false,
      schema: { type: 'string', maxLength: 256 },
      description:
        'Opaque nextCursor from the previous page; timestamps retain database microseconds.',
    });
    parameters.push({
      name: 'limit',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 100, default: 100 },
    });
  }
  if (shape === '/api/v1/notifications/stream') {
    parameters.push({
      name: 'cursor',
      in: 'query',
      required: false,
      description:
        'Base64url cursor from the previous SSE id; may alternatively be sent in Last-Event-ID',
      schema: { type: 'string', maxLength: 256 },
    });
    parameters.push({
      name: 'Last-Event-ID',
      in: 'header',
      required: false,
      schema: { type: 'string', maxLength: 256 },
    });
  }
  if (
    doc?.line.includes('businessId=...') ||
    [
      '/api/v1/consignments/:param/address-context',
      '/api/v1/trips/:param/route/address-audit',
    ].includes(shape)
  )
    parameters.push({
      name: 'businessId',
      in: 'query',
      required: true,
      schema: { type: 'string', format: 'uuid' },
    });
  if (shape === '/api/v1/transport-requests/:param/vehicle-fit-preview') {
    parameters.push({
      name: 'plannedStartAt',
      in: 'query',
      required: false,
      schema: dateTime,
    });
    parameters.push({
      name: 'plannedEndAt',
      in: 'query',
      required: false,
      schema: dateTime,
    });
  }
  if (route.method === 'GET' && shape === '/api/v1/documents') {
    parameters.push({
      name: 'vehicleId',
      in: 'query',
      required: false,
      schema: uuid,
    });
    parameters.push({
      name: 'entityType',
      in: 'query',
      required: false,
      schema: { type: 'string', enum: ['vehicle', 'VEHICLE'] },
    });
  }
  if (route.method === 'GET' && shape === '/api/v1/offers/:param/messages') {
    parameters.push({
      name: 'limit',
      in: 'query',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
    });
    parameters.push({
      name: 'before',
      in: 'query',
      required: false,
      schema: uuid,
      description: 'Older-message cursor from page.nextBefore',
    });
  }
  if (
    route.method === 'GET' &&
    shape === '/api/v1/consignments/:param/review-eligibility'
  ) {
    parameters.push({
      name: 'reviewerBusinessId',
      in: 'query',
      required: true,
      schema: uuid,
    });
  }
  const mutates = ['post', 'put', 'patch'].includes(method);
  const noBody =
    doc?.line.toLowerCase().includes('no body') ||
    shape === '/internal/qstash/worker/tick';
  const requestSchema = requestSchemas[`${route.method} ${shape}`];
  if (mutates && !noBody && !requestSchema)
    missingRequestSchemas.push(`${route.method} ${route.path}`);
  const internal = route.path.startsWith('/internal/');
  const authRoute = route.path.startsWith('/api/auth/');
  const publicRoute = [
    '/health',
    '/ready',
    '/reference',
    '/openapi.json',
    '/api/v1/driver/activation-challenge',
    '/api/auth/email-otp/send-verification-otp',
    '/api/auth/sign-in/email-otp',
    '/api/auth/get-session',
    '/api/auth/turnstile-challenge',
  ].includes(route.path);
  const nonJson = nonJsonResponses[`${route.method} ${shape}`];
  const noContent = noContentResponses.has(`${route.method} ${shape}`);
  const responseSchema = responseSchemas[`${route.method} ${shape}`];
  if (!nonJson && !noContent && !responseSchema)
    missingResponseSchemas.push(`${route.method} ${route.path}`);
  const jsonSuccess = {
    description: 'Successful application response',
    content: {
      'application/json': { schema: responseSchema },
    },
  };
  const okSuccess = nonJson
    ? {
        description: nonJson.description,
        content: {
          [nonJson.mediaType]: {
            schema: nonJson.schema ?? { type: 'string', format: 'binary' },
          },
        },
      }
    : jsonSuccess;
  const retiredVerification = [
    'POST /api/v1/vehicles/:param/demo-verification',
    'POST /api/v1/drivers/:param/demo-kyc',
    'POST /api/v1/driver/demo-kyc-approve',
    'PATCH /api/v1/documents/:param/verification',
  ].includes(`${route.method} ${shape}`);
  const successStatuses = retiredVerification
    ? { 410: { $ref: '#/components/responses/ApiError' } }
    : noContent
      ? { 204: { description: 'Completed with no response body' } }
      : route.returns201
        ? {
            ...(mixedStatusResponses.has(`${route.method} ${shape}`)
              ? { 200: okSuccess }
              : {}),
            201: jsonSuccess,
          }
        : { 200: okSuccess };
  if (
    route.method === 'GET' &&
    shape === '/api/v1/consignments/:param/eway/:param/download'
  ) {
    parameters.push({
      name: 'format',
      in: 'query',
      required: false,
      schema: { type: 'string', enum: ['link', 'file'], default: 'link' },
      description:
        'link returns authorized signed URL metadata; file returns validated PDF/PNG/JPEG bytes for a current unexpired party bill.',
    });
    for (const mime of ['application/pdf', 'image/png', 'image/jpeg'])
      okSuccess.content[mime] = {
        schema: { type: 'string', format: 'binary' },
      };
  }
  const operation = {
    tags: [route.tag],
    operationId,
    summary: doc
      ? doc.line.split('|').at(-2)?.trim().slice(0, 150) ||
        `${route.method} ${route.path}`
      : `${route.method} ${route.path}`,
    description:
      doc?.line ??
      'See docs/api/endpoint-reference.md and the route handler for payload and state rules.',
    ...(parameters.length ? { parameters } : {}),
    ...(doc?.idempotent || route.registration?.includes('idempotent(')
      ? {
          'x-idempotency-key':
            shape === '/api/v1/platform/verifications/:param/:param'
              ? 'Required UUID'
              : 'Required; 8–120 characters',
        }
      : route.registration?.includes('optionallyIdempotent(')
        ? {
            'x-idempotency-key':
              'Optional for online calls; use a stable 8–120 character key for offline replay',
          }
        : {}),
    ...(mutates && !noBody
      ? {
          requestBody: {
            required: !optionalBodies.has(`${route.method} ${shape}`),
            content: { 'application/json': { schema: requestSchema } },
          },
        }
      : {}),
    responses: {
      ...successStatuses,
      400: {
        $ref: authRoute
          ? '#/components/responses/AuthError'
          : '#/components/responses/ApiError',
      },
      401: {
        $ref: authRoute
          ? '#/components/responses/AuthError'
          : '#/components/responses/ApiError',
      },
      403: {
        $ref: authRoute
          ? '#/components/responses/AuthError'
          : '#/components/responses/ApiError',
      },
      404: {
        $ref: authRoute
          ? '#/components/responses/AuthError'
          : '#/components/responses/ApiError',
      },
      409: {
        $ref: authRoute
          ? '#/components/responses/AuthError'
          : '#/components/responses/ApiError',
      },
      ...(shape === '/api/v1/lots/:param/images/:param/complete'
        ? {
            410: { $ref: '#/components/responses/ApiError' },
          }
        : {}),
      429: {
        $ref: authRoute
          ? '#/components/responses/AuthError'
          : '#/components/responses/ApiError',
      },
      503: {
        $ref: authRoute
          ? '#/components/responses/AuthError'
          : '#/components/responses/ApiError',
      },
    },
    security: publicRoute
      ? []
      : route.path === '/internal/qstash/worker/tick'
        ? [{ qstashSignature: [] }]
        : internal
          ? [{ internalBearer: [] }]
          : [{ sessionCookie: [] }, { sessionBearer: [] }],
  };
  paths[path] ??= {};
  paths[path][method] = operation;
}

const spec = {
  openapi: '3.1.0',
  info: {
    title: 'VT Backend API',
    version: '0.2.0',
    description:
      'Generated route inventory with typed request and success response bodies. docs/api/endpoint-reference.md documents inputs, permissions, and state rules. JSON request money fields are safe integers in paise; PostgreSQL int8 response fields are decimal strings.',
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description:
        'Local development; hosted vt-api URL is environment-specific',
    },
  ],
  paths,
  components: {
    securitySchemes: {
      sessionCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 'better-auth.session_token',
        description:
          'Better Auth session cookie; HTTPS may use __Secure- prefix.',
      },
      sessionBearer: {
        type: 'http',
        scheme: 'bearer',
        description: 'Better Auth session bearer token',
      },
      internalBearer: {
        type: 'http',
        scheme: 'bearer',
        description: 'CRON_SECRET operator token',
      },
      qstashSignature: {
        type: 'apiKey',
        in: 'header',
        name: 'Upstash-Signature',
        description:
          'QStash JWT verified against the exact destination URL and raw empty body',
      },
    },
    schemas: {
      ErrorEnvelope: {
        type: 'object',
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              field: { type: 'string' },
              details: {},
            },
          },
        },
      },
      AuthErrorBody: {
        type: 'object',
        required: ['message'],
        properties: {
          message: { type: 'string' },
          code: { type: 'string' },
        },
        additionalProperties: true,
      },
      MoneyMinor: {
        type: 'string',
        pattern: '^[0-9]+$',
        description: 'Integer paise, serialized as a decimal string',
      },
    },
    responses: {
      ApiError: {
        description: 'Application error',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
          },
        },
      },
      AuthError: {
        description: 'Better Auth error',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/AuthErrorBody' },
          },
        },
      },
    },
  },
};
const serialized = `${JSON.stringify(spec, null, 2)}\n`;
if (missingRequestSchemas.length)
  throw new Error(
    `Missing request schemas: ${missingRequestSchemas.join(', ')}`,
  );
if (missingResponseSchemas.length)
  throw new Error(
    `Missing response schemas: ${missingResponseSchemas.join(', ')}`,
  );
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== serialized)
    throw new Error('OpenAPI inventory is stale; run npm run openapi');
} else writeFileSync(output, serialized);
console.log(
  `OpenAPI: ${Object.values(paths).reduce((count, item) => count + Object.keys(item).length, 0)} operations; ` +
    `${Object.keys(requestSchemas).length} typed request bodies; ${Object.keys(responseSchemas).length} typed responses; ` +
    `${missingDescriptions} without reference rows`,
);

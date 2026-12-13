import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const spec = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../docs/api/openapi.yaml', import.meta.url)),
    'utf8',
  ),
);
const operation = (path, method) => {
  const result = spec.paths[path]?.[method];
  assert.ok(result, `Missing ${method.toUpperCase()} ${path}`);
  return result;
};
const successCodes = (path, method) =>
  Object.keys(operation(path, method).responses).filter((code) =>
    code.startsWith('2'),
  );

assert.ok(
  !JSON.stringify(spec).includes('SuccessEnvelope'),
  'Generic success envelopes must not return',
);
for (const [path, methods] of Object.entries(spec.paths))
  for (const [method, contract] of Object.entries(methods)) {
    const successes = Object.entries(contract.responses).filter(([code]) =>
      code.startsWith('2'),
    );
    const retired = new Set([
      'post /api/v1/vehicles/{vehicleId}/demo-verification',
      'post /api/v1/drivers/{driverId}/demo-kyc',
      'post /api/v1/driver/demo-kyc-approve',
      'patch /api/v1/documents/{documentId}/verification',
    ]);
    if (retired.has(`${method} ${path}`)) {
      assert.equal(
        successes.length,
        0,
        `Retired self-approval must not advertise success: ${method} ${path}`,
      );
      assert.equal(
        contract.responses['410']?.$ref,
        '#/components/responses/ApiError',
      );
    } else
      assert.ok(
        successes.length,
        `Missing success response: ${method.toUpperCase()} ${path}`,
      );
    for (const [, result] of successes) {
      if (result.content?.['application/json']) {
        assert.ok(
          result.content['application/json'].schema,
          `Missing JSON success schema: ${method.toUpperCase()} ${path}`,
        );
      }
    }
  }
assert.deepEqual(successCodes('/api/v1/orders', 'post'), ['201']);
assert.deepEqual(
  successCodes('/api/v1/orders/{orderId}/payments/demo', 'post'),
  ['201'],
);
assert.deepEqual(successCodes('/api/v1/offers/{offerId}/respond', 'post'), [
  '200',
]);
assert.deepEqual(
  successCodes('/api/v1/transport-requests/{requestId}/accept', 'post'),
  ['200', '201'],
);
assert.deepEqual(
  successCodes('/api/v1/fleet/corridors/{corridorId}', 'delete'),
  ['204'],
);
assert.ok(
  operation('/api/v1/lots/{lotId}/images/upload-intents', 'post').responses[
    '201'
  ].content['application/json'].schema.properties.data.required.includes(
    'expiresAt',
  ),
);
assert.ok(
  operation('/api/v1/lots/{lotId}/images/{imageId}/complete', 'post').responses[
    '410'
  ],
);
assert.equal(
  operation('/api/auth/turnstile-challenge', 'get').responses['200'].content[
    'text/html'
  ].schema.type,
  'string',
);

assert.equal(
  operation('/api/v1/reference/pins/{pinCode}', 'get').parameters[0].schema
    .pattern,
  '^[0-9]{6}$',
);
assert.equal(
  operation('/api/v1/consignments/{consignmentId}/qr.svg', 'get').responses[
    '200'
  ].content['image/svg+xml'].schema.format,
  'binary',
);
assert.equal(
  operation('/api/v1/orders/{orderId}/invoice-drafts/{draftId}/pdf', 'get')
    .responses['200'].content['application/pdf'].schema.format,
  'binary',
);
assert.deepEqual(
  Object.keys(
    operation('/api/v1/driver/push-devices/{deviceId}', 'delete').responses,
  ).filter((code) => code.startsWith('2')),
  ['204'],
);
for (const path of [
  '/api/v1/reference/geocode',
  '/api/v1/reference/market-prices',
  '/api/v1/realtime/token',
]) {
  assert.ok(
    operation(path, 'get').parameters.some(
      (parameter) => parameter.in === 'query',
    ),
  );
}
const market = operation('/api/v1/reference/market-prices', 'get');
const mappedMarket = operation('/api/v1/reference/market-prices/mapped', 'get');
assert.ok(
  mappedMarket.parameters.some(
    (parameter) => parameter.name === 'commodityId' && parameter.required,
  ),
);
assert.ok(
  mappedMarket.parameters.some(
    (parameter) => parameter.name === 'unitCode' && parameter.required,
  ),
);
assert.ok(
  mappedMarket.responses['200'].content[
    'application/json'
  ].schema.required.includes('mapping'),
);
assert.equal(
  market.parameters.find((parameter) => parameter.name === 'offset').schema
    .default,
  0,
);
assert.equal(
  market.parameters.find((parameter) => parameter.name === 'limit').schema
    .default,
  50,
);
assert.deepEqual(
  market.responses['200'].content['application/json'].schema.required,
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
);
const authSend = operation('/api/auth/email-otp/send-verification-otp', 'post');
assert.deepEqual(
  authSend.requestBody.content['application/json'].schema.required,
  ['email', 'type'],
);
assert.deepEqual(authSend.security, []);
assert.deepEqual(
  Object.keys(authSend.responses).filter((code) => code.startsWith('2')),
  ['200'],
);
assert.equal(
  operation('/api/auth/get-session', 'get').responses['200'].content[
    'application/json'
  ].schema.type.includes('null'),
  true,
);
assert.equal(
  operation('/api/auth/sign-out', 'post').requestBody.required,
  false,
);
const orderDetail = operation('/api/v1/orders/{orderId}', 'get').responses[
  '200'
].content['application/json'].schema.properties.data;
for (const field of [
  'items',
  'consignments',
  'journey',
  'paymentRecords',
  'advancePaymentRecord',
  'balancePaymentRecord',
  'financialScope',
  'paymentSummary',
  'freightView',
  'landedTotalMinor',
]) {
  assert.ok(
    orderDetail.required.includes(field),
    `Order detail must include ${field}`,
  );
}
assert.equal(
  orderDetail.properties.advance_due_minor.anyOf[0].$ref,
  '#/components/schemas/MoneyMinor',
);
const requestAccept = operation(
  '/api/v1/transport-requests/{requestId}/accept',
  'post',
).responses['200'].content['application/json'].schema.properties.data;
assert.ok(requestAccept.required.includes('planningState'));
const vehicleList = operation('/api/v1/vehicles', 'get');
assert.ok(
  vehicleList.parameters.some(
    (parameter) => parameter.name === 'businessId' && parameter.required,
  ),
);
const vehicleRecord =
  vehicleList.responses['200'].content['application/json'].schema.properties
    .data.items;
assert.deepEqual(vehicleRecord.required, [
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
]);
for (const numericColumn of ['payload_kg', 'volume_m3', 'package_capacity']) {
  assert.equal(
    vehicleRecord.properties[numericColumn].type,
    'string',
    `PostgreSQL numeric vehicle field ${numericColumn} must be serialized as a string`,
  );
}
const createVehicle = operation('/api/v1/vehicles', 'post');
assert.deepEqual(
  createVehicle.requestBody.content['application/json'].schema.required,
  [
    'ownerBusinessId',
    'registrationNumber',
    'bodyType',
    'payloadKg',
    'volumeM3',
    'packageCapacity',
    'maxCargoLengthM',
  ],
);
assert.deepEqual(
  Object.keys(createVehicle.responses).filter((code) => code.startsWith('2')),
  ['201'],
);
const updateAvailability = operation(
  '/api/v1/vehicles/{vehicleId}/availability',
  'patch',
);
assert.deepEqual(
  updateAvailability.requestBody.content['application/json'].schema.properties
    .status.enum,
  ['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE'],
);
assert.ok(
  operation('/api/v1/vehicles/{vehicleId}/demo-verification', 'post').responses[
    '410'
  ],
);
const vehicleCategories = operation(
  '/api/v1/reference/vehicle-categories',
  'get',
).responses['200'].content['application/json'].schema.properties.data.items;
assert.deepEqual(vehicleCategories.required, ['id', 'code', 'name']);
const vehicleModels = operation('/api/v1/reference/vehicle-models', 'get')
  .responses['200'].content['application/json'].schema.properties.data.items;
assert.deepEqual(vehicleModels.required, [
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
]);
assert.ok(vehicleModels.properties.indicative_payload_text);
assert.ok(vehicleModels.properties.fuel_options);
assert.ok(
  createVehicle.requestBody.content[
    'application/json'
  ].schema.properties.fuelType.enum.includes('MANUAL'),
);
assert.ok(
  createVehicle.requestBody.content[
    'application/json'
  ].schema.properties.bodyTypeCode.enum.includes('TANKER'),
);
const catalogueList = operation('/api/v1/lots', 'get');
assert.deepEqual(
  catalogueList.parameters.map((parameter) => parameter.name),
  [
    'q',
    'sellerBusinessId',
    'commodityId',
    'categoryId',
    'categoryName',
    'subcategoryName',
    'commodityName',
    'unitCode',
    'minPriceMinor',
    'maxPriceMinor',
    'page',
    'limit',
  ],
);
assert.equal(
  catalogueList.parameters.find((parameter) => parameter.name === 'page').schema
    .default,
  1,
);
assert.equal(
  catalogueList.parameters.find((parameter) => parameter.name === 'limit')
    .schema.default,
  20,
);
assert.deepEqual(
  catalogueList.parameters.find((parameter) => parameter.name === 'unitCode')
    .schema.enum,
  ['KG', 'TONNE', 'MT', 'QUINTAL', 'LITRE', 'PIECE', 'BAG', 'BOX', 'CARTON'],
);
const catalogueLot =
  catalogueList.responses['200'].content['application/json'].schema.properties
    .data.items;
for (const field of [
  'seller_name',
  'origin_location',
  'created_at',
  'updated_at',
]) {
  assert.ok(
    catalogueLot.properties[field],
    `Catalogue lot contract must describe ${field}`,
  );
}
const ownedLots = operation('/api/v1/lots/mine', 'get');
assert.ok(
  ownedLots.parameters.some(
    (parameter) => parameter.name === 'businessId' && parameter.required,
  ),
);
const ownedLot =
  ownedLots.responses['200'].content['application/json'].schema.properties.data
    .items;
assert.deepEqual(ownedLot.required, catalogueLot.required);
const lotDetail = operation('/api/v1/lots/{lotId}', 'get').responses['200']
  .content['application/json'].schema.properties.data;
assert.deepEqual(lotDetail.required, catalogueLot.required);
const commodityReference = operation('/api/v1/reference/commodities', 'get')
  .responses['200'].content['application/json'].schema.properties.data.items;
assert.ok(commodityReference.required.includes('name'));
const unitReference = operation('/api/v1/reference/units', 'get').responses[
  '200'
].content['application/json'].schema.properties.data.items;
assert.ok(unitReference.required.includes('code'));
const notificationRecord = operation('/api/v1/notifications', 'get').responses[
  '200'
].content['application/json'].schema.properties.data.items;
assert.deepEqual(notificationRecord.required, [
  'id',
  'auth_user_id',
  'kind',
  'payload',
  'read_at',
  'created_at',
]);
assert.equal(notificationRecord.properties.payload.type, 'object');
assert.equal(notificationRecord.properties.read_at.type.includes('null'), true);
const markedNotification = operation(
  '/api/v1/notifications/{notificationId}/read',
  'post',
).responses['200'].content['application/json'].schema.properties.data;
assert.deepEqual(markedNotification.required, notificationRecord.required);
const markAllNotifications = operation('/api/v1/notifications/read-all', 'post')
  .responses['200'].content['application/json'].schema.properties.data;
assert.deepEqual(markAllNotifications.required, ['updatedCount']);
const supportCreate = operation('/api/v1/driver/support-requests', 'post');
assert.deepEqual(
  supportCreate.requestBody.content['application/json'].schema.required,
  ['clientRequestId', 'category', 'subject', 'description'],
);
assert.equal(
  supportCreate.responses['200'].content['application/json'].schema.properties
    .replayed.type,
  'boolean',
);
const supportRecord = operation(
  '/api/v1/driver/support-requests/{requestId}',
  'get',
).responses['200'].content['application/json'].schema.properties.data;
assert.ok(supportRecord.required.includes('client_request_id'));
assert.deepEqual(supportRecord.properties.status.enum, [
  'OPEN',
  'IN_REVIEW',
  'RESOLVED',
]);
const qstashTick = operation('/internal/qstash/worker/tick', 'post');
assert.deepEqual(qstashTick.security, [{ qstashSignature: [] }]);
assert.equal(qstashTick.requestBody, undefined);
assert.deepEqual(
  Object.keys(qstashTick.responses).filter((code) => code.startsWith('2')),
  ['200'],
);
console.log('OpenAPI integration contract checks passed');

const entityDecision = operation(
  '/api/v1/platform/verifications/{kind}/{id}',
  'post',
);
assert.deepEqual(
  entityDecision.parameters.find((p) => p.name === 'kind').schema.enum,
  ['DRIVER', 'VEHICLE'],
);
assert.equal(
  entityDecision.parameters.find((p) => p.name === 'Idempotency-Key').schema
    .format,
  'uuid',
);
assert.ok(
  entityDecision.requestBody.content[
    'application/json'
  ].schema.required.includes('expectedRevision'),
);

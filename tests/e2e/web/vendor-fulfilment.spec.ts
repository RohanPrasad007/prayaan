import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';

// The redesigned order workspaces disclose secondary records on demand.
// Exercise their real summary controls before testing the contained workflows.
async function expandOrderSections(page: Page) {
  if (!new URL(page.url()).pathname.startsWith('/orders/')) return;
  await expect(page.locator('main h1')).toBeVisible();
  for (let pass = 0; pass < 3; pass++) {
    for (const summary of await page.locator('summary').all()) {
      if (await summary.isVisible()) {
        const open = await summary.evaluate(
          (node) => (node.parentElement as HTMLDetailsElement).open,
        );
        if (!open) await summary.click();
      }
    }
  }
}

const seller = '550e8400-e29b-41d4-a716-446655440001',
  buyer = '550e8400-e29b-41d4-a716-446655440002',
  cargo = '550e8400-e29b-41d4-a716-446655440003',
  order = '550e8400-e29b-41d4-a716-446655440004',
  user = '550e8400-e29b-41d4-a716-446655440005',
  trip = '550e8400-e29b-41d4-a716-446655440006',
  challenge = '550e8400-e29b-41d4-a716-446655440007';
async function fixture(
  page: Page,
  mode: 'CARRIER' | 'SELF',
  options: {
    contacts?: boolean;
    preAdvance?: boolean;
    onboarding?: boolean;
    both?: boolean;
    emailOnly?: boolean;
  } = {},
) {
  let actingBuyer = false,
    ready = mode === 'SELF',
    status = options.preAdvance
      ? 'READY'
      : mode === 'SELF'
        ? 'READY'
        : 'ASSIGNED',
    version = 2,
    dispatch: any = null;
  let cargoSource = 'SELLER_DECLARED_PLANNING';
  let pickupIssuedAt: number | null = null,
    pickupCount = 0;
  const pickupChallenge = () =>
    `550e8400-e29b-41d4-a716-${String(446655440007 + pickupCount).padStart(12, '0')}`;
  const pickupState = () => {
    const now = Date.now(),
      retry =
        pickupIssuedAt === null
          ? 0
          : Math.max(0, Math.ceil((pickupIssuedAt + 60000 - now) / 1000));
    return {
      consignmentId: cargo,
      consignmentStatus: status,
      cargoReady: ready,
      quoteState: 'ACCEPTED',
      assignmentReady: true,
      tripId: trip,
      canIssueCode: ready && retry === 0,
      blocker: retry
        ? {
            code: 'PICKUP_CODE_RATE_LIMIT',
            responsibleRole: 'SELLER',
            action: 'Wait until the displayed reissue time',
          }
        : ready
          ? null
          : {
              code: 'CARGO_NOT_READY',
              responsibleRole: 'SELLER',
              action: 'Measure and stage this cargo',
            },
      serverNow: new Date(now).toISOString(),
      codeState:
        pickupIssuedAt === null
          ? 'NONE'
          : pickupIssuedAt + 300000 <= now
            ? 'EXPIRED'
            : 'ACTIVE',
      challengeId: pickupIssuedAt === null ? null : pickupChallenge(),
      codeExpiresAt:
        pickupIssuedAt === null
          ? null
          : new Date(pickupIssuedAt + 300000).toISOString(),
      reissueAt:
        pickupIssuedAt === null
          ? null
          : new Date(pickupIssuedAt + 60000).toISOString(),
      retryAfterSeconds: retry,
    };
  };
  let enrolled = !options.onboarding,
    profileName = 'Fulfilment browser fixture';
  const contactWrites: { path: string; body: Record<string, unknown> }[] = [];
  const defaults = new Map<
    string,
    {
      contact_name: string;
      phone_e164: string | null;
      phone_verification: string;
      updated_at: string;
    }
  >();
  const snapshot = (
    kind: string,
    name: string,
    phone: string | null,
    source = 'BUSINESS_DEFAULT',
  ) => ({
    contactName: name,
    contactPhone: phone,
    contactRole: kind === 'PICKUP' ? 'SELLER_PICKUP' : 'BUYER_DELIVERY',
    contactSource: source,
    contactAvailability: phone ? 'AVAILABLE' : 'MISSING_PHONE',
    contactPhoneVerification: 'UNVERIFIED',
    contactCapturedAt: '2026-12-12T00:00:00Z',
  });
  let pickup = snapshot('PICKUP', 'Booked dispatcher', '+919876543211'),
    delivery = snapshot('DELIVERY', 'Booked receiver', '+919876543212');
  let loseDefaultReply = Boolean(options.onboarding);
  const reads: string[] = [];
  const writes: { path: string; body: any; key: string | undefined }[] = [];
  await page.addInitScript(
    ({ seller }) => {
      if (!localStorage.getItem('vt_active_business_id'))
        localStorage.setItem('vt_active_business_id', seller);
      if (!localStorage.getItem('vt_vendor_workspace_preference_v1'))
        localStorage.setItem(
          'vt_vendor_workspace_preference_v1',
          JSON.stringify({ state: { activeWorkspace: 'SELLER' }, version: 0 }),
        );
    },
    { seller },
  );
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname,
      method = req.method();
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3200',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (data: unknown, code = 200) =>
      route.fulfill({
        status: code,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (method === 'GET') reads.push(path);
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: 'fixture-session',
          userId: user,
          expiresAt: '2027-12-11T00:00:00Z',
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
          token: 'fixture-only',
        },
        user: {
          id: user,
          name: 'Fulfilment browser fixture',
          email: 'fulfilment@example.test',
          emailVerified: true,
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
      });
    if (path === '/api/v1/app-context/vendor')
      return reply({
        data: {
          app: 'vendor',
          userId: user,
          displayName: 'Browser fixture',
          state: enrolled ? 'READY' : 'ONBOARDING_REQUIRED',
          context: enrolled
            ? {
                businessId: actingBuyer ? buyer : seller,
                businessName: actingBuyer ? 'Buyer fixture' : 'Seller fixture',
                capabilities:
                  options.onboarding || options.both
                    ? ['BUYER', 'SELLER']
                    : [actingBuyer ? 'BUYER' : 'SELLER'],
              }
            : null,
          choices: [],
        },
      });
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: user,
          email: 'fulfilment@example.test',
          phoneNumber: options.emailOnly ? null : '+919876543210',
          profile: { display_name: profileName },
          businesses: enrolled
            ? [
                {
                  id: actingBuyer ? buyer : seller,
                  name: actingBuyer ? 'Buyer fixture' : 'Seller fixture',
                  kind: 'VENDOR',
                  status: 'ACTIVE',
                  role: 'OWNER',
                  capabilities:
                    options.onboarding || options.both
                      ? ['BUYER', 'SELLER']
                      : [actingBuyer ? 'BUYER' : 'SELLER'],
                },
              ]
            : [],
        },
      });
    if (
      options.onboarding &&
      path === '/api/v1/me/profile' &&
      method === 'PATCH'
    ) {
      expect(req.postDataJSON()).toEqual({ displayName: 'Setup Dispatcher' });
      profileName = 'Setup Dispatcher';
      return reply({ data: { display_name: profileName } });
    }
    if (
      options.onboarding &&
      path === '/api/v1/businesses' &&
      method === 'POST'
    ) {
      writes.push({
        path,
        body: req.postDataJSON(),
        key: req.headers()['idempotency-key'],
      });
      enrolled = true;
      return reply({ data: { id: seller } }, 201);
    }
    if (options.contacts && path.includes('/operation-contacts/')) {
      const kind = path.split('/').at(-1)!;
      const businessId = path.split('/')[4];
      if (method === 'PUT') {
        const body = req.postDataJSON();
        contactWrites.push({ path, body });
        const current = defaults.get(businessId + kind);
        expect(body.expectedUpdatedAt).toBe(current?.updated_at ?? null);
        const record = {
          contact_name: body.contactName,
          phone_e164: body.contactPhone,
          phone_verification: 'UNVERIFIED',
          updated_at: `2026-12-12T00:00:${String(contactWrites.length).padStart(2, '0')}.123456Z`,
        };
        defaults.set(businessId + kind, record);
        if (loseDefaultReply && kind === 'DELIVERY') {
          loseDefaultReply = false;
          return reply(
            { error: { message: 'Controlled lost default response' } },
            503,
          );
        }
      }
      return reply({
        data: {
          businessId,
          kind,
          contact: defaults.get(businessId + kind) ?? null,
        },
      });
    }
    if (
      options.contacts &&
      path.includes(`/consignments/${cargo}/contacts/`) &&
      method === 'PUT'
    ) {
      const kind = path.split('/').at(-1)!;
      const body = req.postDataJSON();
      contactWrites.push({ path, body });
      expect(body.expectedVersion).toBe(version);
      const updated = snapshot(
        kind,
        body.contactName,
        body.contactPhone,
        'BOOKING_UPDATE',
      );
      if (kind === 'PICKUP') pickup = updated;
      else delivery = updated;
      version++;
      return reply({
        data: { consignmentId: cargo, kind, contact: updated, changed: true },
      });
    }
    const orderData = {
      id: order,
      public_ref: 'ORD-FULFILMENT-FIXTURE',
      buyer_business_id: buyer,
      status: options.preAdvance
        ? 'PLACED'
        : status === 'ASSIGNED' || status === 'READY'
          ? 'CONFIRMED'
          : status,
      goods_subtotal_minor: '10000',
      freight_total_minor: '1000',
      total_minor: '11000',
      advance_due_minor: '3000',
      version,
      placed_at: '2026-12-11T00:00:00Z',
      consignments: [
        {
          id: cargo,
          order_id: order,
          seller_business_id: seller,
          seller_name: 'Seller fixture',
          status,
          is_cargo_ready: ready,
          cargo_measurement_source: cargoSource,
          version,
          packing_version: 1,
          weight_kg: options.preAdvance ? 100 : 200,
          volume_m3: options.preAdvance ? 1 : 2,
          package_count: 10,
          package_equivalent: 10,
          required_body_type: 'CLOSED',
          requires_refrigeration: true,
          is_hazmat: false,
          origin: {
            city: 'Pune',
            locationName: 'Loading Gate 4',
            address: 'Warehouse Gate 4',
            ...(options.contacts ? pickup : {}),
          },
          destination: {
            city: 'Mumbai',
            address: 'Buyer gate',
            ...(options.contacts ? delivery : {}),
          },
        },
      ],
      items: [],
      journey: [
        {
          consignmentId: cargo,
          sellerDispatch: dispatch,
          trip:
            mode === 'CARRIER'
              ? {
                  id: trip,
                  public_ref: 'TRIP-FIXTURE',
                  status: 'ACKNOWLEDGED',
                }
              : undefined,
        },
      ],
    };
    if (path === `/api/v1/orders/${order}`) return reply({ data: orderData });
    if (path === '/api/v1/orders')
      return reply({
        data: {
          buyerOrders: actingBuyer ? [orderData] : [],
          sellerOrders: actingBuyer ? [] : [orderData],
        },
      });
    if (path.endsWith('/pickup-code-readiness'))
      return reply({ data: pickupState() });
    if (path === `/api/v1/businesses/${seller}`)
      return reply({ data: { id: seller, self_dispatch_enabled: true } });
    if (method === 'POST') {
      const body = req.postDataJSON();
      writes.push({ path, body, key: req.headers()['idempotency-key'] });
      if (path.endsWith('/ready')) {
        if (body.mode === 'PROFILE') {
          expect(body.expectedConsignmentVersion).toBe(version);
          expect(body.expectedPackingVersion).toBe(1);
          expect(body).not.toHaveProperty('weightKg');
          cargoSource = 'SELLER_PROFILE_CONFIRMED';
        }
        ready = true;
        version++;
        return reply({
          data: {
            id: cargo,
            is_cargo_ready: true,
            cargo_measurement_source: cargoSource,
          },
        });
      }
      if (path.endsWith('/pickup-code')) {
        pickupIssuedAt = Date.now();
        pickupCount++;
        return reply({
          data: {
            code: String(654320 + pickupCount),
            tripId: trip,
            challengeId: pickupChallenge(),
            expiresInSeconds: 300,
            issuedAt: new Date(pickupIssuedAt).toISOString(),
            expiresAt: new Date(pickupIssuedAt + 300000).toISOString(),
            reissueAt: new Date(pickupIssuedAt + 60000).toISOString(),
            serverNow: new Date(pickupIssuedAt).toISOString(),
          },
        });
      }
      if (path.endsWith('/self-dispatch')) {
        status = 'IN_TRANSIT';
        version++;
        dispatch = {
          id: challenge,
          consignmentId: cargo,
          status,
          vehicleRegistration: body.vehicleRegistration,
          driverName: body.driverName,
        };
        return reply({ data: { consignment_id: cargo, status } }, 201);
      }
      if (path.endsWith('/submit-delivery')) {
        status = 'DELIVERY_PENDING_CONFIRMATION';
        version++;
        dispatch = {
          ...dispatch,
          status,
          proofReference: body.proofReference,
          receiverName: body.receiverName,
        };
        return reply({ data: { consignment_id: cargo, status } });
      }
      if (path === '/api/v1/action-confirmations')
        return reply({
          data: {
            confirmationId: challenge,
            expiresInSeconds: 300,
            resourceId: cargo,
          },
        });
      if (path.endsWith('/verify')) return reply({ data: { verified: true } });
      if (path.endsWith('/confirm-delivery')) {
        status = 'DELIVERED';
        version++;
        dispatch = { ...dispatch, status };
        return reply({ data: { consignment_id: cargo, status } });
      }
    }
    return reply({ data: [] });
  });
  return {
    reads,
    advanceVersion: () => {
      version++;
    },
    writes,
    contactWrites,
    pickupState,
    advancePickup: (ms: number) => {
      if (pickupIssuedAt !== null) pickupIssuedAt -= ms;
    },
    defaults,
    asBuyer: async () => {
      actingBuyer = true;
      await page.evaluate(
        ({ buyer }) => {
          localStorage.setItem('vt_active_business_id', buyer);
          localStorage.setItem(
            'vt_vendor_workspace_preference_v1',
            JSON.stringify({ state: { activeWorkspace: 'BUYER' }, version: 0 }),
          );
        },
        { buyer },
      );
      await page.reload();
    },
  };
}
test('seller stages measured cargo, preserves cold chain and issues a real expiring on-site code', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER');
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  await expect(
    page.getByRole('heading', {
      name: 'Prepare & hand over cargo',
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
    }),
  ).toBeDisabled();
  await page
    .getByRole('button', {
      name: 'Use actual measured totals instead (legacy capacity units)',
    })
    .click();
  for (const [label, value] of [
    ['Measured weight (kg)', '200'],
    ['Measured volume (m\u00b3)', '2'],
    ['Actual package count', '10'],
    ['Measured package equivalents', '10'],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByLabel(/I measured this cargo/).check();
  await page
    .getByRole('button', { name: 'Confirm cargo staged and ready' })
    .click();
  await expect(
    page.getByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
      exact: true,
    }),
  ).toBeEnabled();
  await expect(
    page.getByRole('region', {
      name: 'Prepare & hand over cargo',
      exact: true,
    }),
  ).toHaveCount(1);
  expect(
    state.writes.find((w) => w.path.endsWith('/ready'))?.body,
  ).toMatchObject({
    weightKg: 200,
    requiresRefrigeration: true,
    isHazmat: false,
    requiredBodyType: 'CLOSED',
  });
  await page
    .getByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
    })
    .click();
  await expect(page.getByText('654321', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
    }),
  ).toBeDisabled();
  const accessibility = await new AxeBuilder({ page })
    .include('section[aria-label="Prepare & hand over cargo"]')
    .analyze();
  expect(accessibility.violations).toEqual([]);
});
test('seller-managed carriage requires real transport and proof before independent buyer email sign-off', async ({
  page,
}) => {
  const state = await fixture(page, 'SELF');
  await page.goto(`http://127.0.0.1:3200/orders/${order}/fulfilment`);
  await expandOrderSections(page);
  await page
    .getByLabel('Seller-declared vehicle registration', { exact: true })
    .fill('MH12AB1234');
  await page
    .getByLabel('Seller-declared Driver name', { exact: true })
    .fill('Fixture Driver');
  await page
    .getByLabel('Driver phone (E.164 or Indian mobile)', { exact: true })
    .fill('9876543210');
  await page.getByLabel(/I confirm the actual vehicle/).check();
  await page
    .getByRole('button', { name: 'Start seller-managed delivery' })
    .click();
  await page
    .getByLabel('Delivery proof reference', { exact: true })
    .fill('POD-BROWSER-FIXTURE');
  await page
    .getByLabel('Receiver name', { exact: true })
    .fill('Fixture Receiver');
  await page
    .getByLabel(/I confirm this is the actual delivery evidence/)
    .check();
  await page
    .getByRole('button', { name: 'Submit seller delivery proof' })
    .click();
  await expect(
    page.getByText(/Proof submitted\. Awaiting the buyer/),
  ).toBeVisible();
  expect(state.writes.some((w) => w.path.endsWith('/confirm-delivery'))).toBe(
    false,
  );
  await state.asBuyer();
  await expandOrderSections(page);
  await expect(
    page.getByRole('heading', {
      name: /Confirm this consignment.*actual receipt/,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Prepare & hand over cargo',
      exact: true,
    }),
  ).toBeHidden();
  await page
    .getByRole('button', { name: 'Request buyer email confirmation' })
    .click();
  await page
    .getByLabel('Buyer email action code', { exact: true })
    .fill('123456');
  await page.getByLabel(/I actually received this consignment/).check();
  await page
    .getByRole('button', { name: 'Verify email and confirm actual receipt' })
    .click();
  await expect(
    page.getByText('Cargo: Delivered', { exact: true }),
  ).toBeVisible();
  expect(
    state.writes.find((w) => w.path === '/api/v1/action-confirmations')?.body,
  ).toEqual({ action: 'CONFIRM_DELIVERY', resourceId: cargo });
  expect(
    state.writes.find((w) => w.path.endsWith('/self-dispatch'))?.body
      .driverPhoneE164,
  ).toBe('+919876543210');
  expect(
    state.writes.filter((w) => w.path.endsWith('/submit-delivery')),
  ).toHaveLength(1);
});

test('seller bank-credit confirmation requires actual statement consent and stays distinct from a payer claim', async ({
  page,
}) => {
  await fixture(page, 'CARRIER');
  let confirmed = false;
  const claims: unknown[] = [];
  const instructionId = '550e8400-e29b-41d4-a716-446655440008';
  const headers = {
    'access-control-allow-origin': 'http://127.0.0.1:3200',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'cache-control': 'private, no-store',
  };
  const reply = (route: Route, data: unknown) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers })
      : route.fulfill({
          headers,
          contentType: 'application/json',
          body: JSON.stringify({ data }),
        });
  await page.route('**/api/v1/consignments/*/bank-instructions*', (route) =>
    reply(route, [
      {
        id: instructionId,
        consignmentId: cargo,
        purpose: 'GOODS',
        paymentReference: 'VT-BANK-BROWSER',
        status: confirmed ? 'PAYEE_CONFIRMED' : 'PAYER_CLAIMED',
        amountMinor: '10000',
        currency: 'INR',
        payerBusinessId: buyer,
        payeeBusinessId: seller,
        orderVersion: 2,
        freightEstimateId: null,
        beneficiary: {
          version: 2,
          accountHolder: 'Controlled seller holder',
          accountNumber: '123456789012',
          accountLast4: '9012',
          ifsc: 'TEST0123456',
        },
        claimedUtr: 'BROWSERUTR123',
        claimedAmountMinor: '10000',
        confirmedAmountMinor: confirmed ? '10000' : null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]),
  );
  await page.route('**/api/v1/bank-instructions/*/events', (route) =>
    reply(route, []),
  );
  await page.route('**/api/v1/bank-instructions/*/confirm-credit', (route) => {
    if (route.request().method() === 'OPTIONS') return reply(route, null);
    claims.push(route.request().postDataJSON());
    confirmed = true;
    return reply(route, { id: instructionId, status: 'PAYEE_CONFIRMED' });
  });
  await page.goto(`http://127.0.0.1:3200/orders/${order}/fulfilment`);
  await expandOrderSections(page);
  const panel = page.getByRole('region', {
    name: 'Direct bank payment records',
  });
  await expect(
    panel.getByText('Payer reported transfer — credit NOT confirmed'),
  ).toBeVisible();
  await expect(panel.getByText('123456789012', { exact: true })).toHaveCount(0);
  const form = panel.getByRole('form', {
    name: 'Confirm actual bank credit — payee attestation',
  });
  await form.getByLabel('Actual bank amount in rupees').fill('100.00');
  const now = new Date(Date.now() - 3600000),
    at = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  await form.getByLabel('Actual bank time (your local timezone)').fill(at);
  await form
    .getByLabel('Action evidence / reason note')
    .fill('Compared actual controlled bank statement');
  await form.getByRole('checkbox').check();
  await form.getByRole('button').click();
  await expect(
    panel.getByText(
      'Payee confirmed bank credit — not independently bank verified',
    ),
  ).toBeVisible();
  expect(claims).toEqual([
    expect.objectContaining({
      utr: 'BROWSERUTR123',
      creditedAmountMinor: '10000',
      statementChecked: true,
    }),
  ]);
  await expect(
    panel.getByRole('button', { name: 'Check confirmed-credit order release' }),
  ).toHaveCount(0);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Direct bank payment records"]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
});

function guidanceReply(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status: route.request().method() === 'OPTIONS' ? 204 : status,
    headers: {
      'access-control-allow-origin': 'http://127.0.0.1:3200',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}
test('seller sees fallback and cooldown guidance, keeps invalid measurement drafts, and stages once; mobile keyboard and accessibility', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER');
  let ready = false;
  await page.route('**/api/v1/consignments/*/pickup-code-readiness', (route) =>
    guidanceReply(route, {
      data: {
        ...state.pickupState(),
        ...(!ready ? { canIssueCode: false, blocker: null } : {}),
      },
    }),
  );
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  const panel = page.getByRole('region', {
      name: 'Prepare & hand over cargo',
    }),
    issue = panel.getByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
    }),
    staging = panel.getByRole('button', {
      name: 'Confirm cargo staged and ready',
    });
  await panel
    .getByRole('button', {
      name: 'Use actual measured totals instead (legacy capacity units)',
    })
    .click();
  await expect(issue).toHaveAccessibleDescription(
    /Current permission to generate a pickup PIN is not confirmed/,
  );
  await expect(staging).toHaveAccessibleDescription(
    /positive whole package count/,
  );
  await staging.click();
  await expect(
    panel.getByText('Enter the measured value.').first(),
  ).toBeVisible();
  expect(state.writes).toHaveLength(0);
  for (const [label, value] of [
    ['Measured weight (kg)', '200'],
    ['Measured volume (m³)', '2'],
    ['Actual package count', '1.5'],
    ['Measured package equivalents', '10'],
  ])
    await panel.getByLabel(label, { exact: true }).fill(value);
  await panel.getByLabel(/I measured this cargo/).check();
  await staging.click();
  await expect(panel.getByText('Use a whole package count.')).toBeVisible();
  await expect(
    panel.getByLabel('Actual package count', { exact: true }),
  ).toHaveValue('1.5');
  expect(state.writes).toHaveLength(0);
  await panel.getByLabel('Actual package count', { exact: true }).fill('10');
  ready = true;
  await staging.click();
  await expect(panel).toHaveCount(1);
  await expect(issue).toBeEnabled();
  expect(state.writes.filter((w) => w.path.endsWith('/ready'))).toHaveLength(1);
  await issue.focus();
  await page.keyboard.press('Enter');
  await expect(panel.getByText('654321', { exact: true })).toBeVisible();
  await expect(issue).toBeDisabled();
  await expect(issue).toHaveAccessibleDescription(
    /new pickup PIN can be requested in/,
  );
  expect(
    state.writes.filter((w) => w.path.endsWith('/pickup-code')),
  ).toHaveLength(1);
  await page.setViewportSize({ width: 390, height: 844 });
  const scan = await new AxeBuilder({ page })
    .include('[aria-label="Prepare & hand over cargo"]')
    .analyze();
  expect(
    scan.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('buyer checkout explains gate, receiver, packing failure, fresh preview and consent without premature order writes', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER'),
    lot = '550e8400-e29b-41d4-a716-446655440041',
    gate = '550e8400-e29b-41d4-a716-446655440042';
  const advances = await advanceRoutes(page);
  let fail = true;
  const previews: unknown[] = [];
  await page.route('**/api/v1/cart*', (route) =>
    guidanceReply(route, {
      data: {
        id: 'cart-fixture',
        buyerBusinessId: buyer,
        items: [
          {
            lot_id: lot,
            title: 'Controlled rice',
            unit_code: 'KG',
            seller_business_id: seller,
            seller_business_name: 'Seller fixture',
            quantity: '2',
            asking_price_minor: '50000',
            available_qty: '10',
            minimum_order_qty: '1',
            status: 'PUBLISHED',
            origin_location: { city: 'Pune', address: 'Warehouse entrance' },
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/businesses/*/locations', (route) =>
    guidanceReply(route, {
      data: [
        {
          id: gate,
          business_id: buyer,
          kind: 'DELIVERY_GATE',
          current_version: 2,
          confirmation_status: 'USER_CONFIRMED',
          label: 'Controlled receiver gate',
          city: 'Delhi',
          address_line: 'Controlled unloading entrance',
          latitude: '28.63',
          longitude: '77.22',
        },
      ],
    }),
  );
  await page.route(
    '**/api/v1/businesses/*/operation-contacts/DELIVERY',
    (route) =>
      guidanceReply(route, {
        data: { businessId: buyer, kind: 'DELIVERY', contact: null },
      }),
  );
  await page.route('**/api/v1/checkout/freight-preview', (route) => {
    if (route.request().method() === 'OPTIONS')
      return guidanceReply(route, null);
    previews.push(route.request().postDataJSON());
    return guidanceReply(
      route,
      fail
        ? {
            error: {
              code: 'PACKING_PROFILE_REQUIRED',
              message: 'Listing packing is required',
            },
          }
        : {
            data: {
              buyerBusinessId: buyer,
              priceSource: 'STANDARD_LISTING_PRICES',
              goodsSubtotalMinor: '100000',
              freightTotalMinor: '25000',
              totalMinor: '125000',
              advanceDueMinor: '25000',
              advanceSchedule: 'UPFRONT_20_TOTAL',
              previewOnly: true,
              reservesStock: false,
              reservesVehicle: false,
              observedAt: new Date().toISOString(),
              expiresInSeconds: 300,
              tariffDemo: true,
              consignments: [],
            },
          },
      fail ? 409 : 200,
    );
  });
  await page.goto('http://127.0.0.1:3200/profile');
  await state.asBuyer();
  await expandOrderSections(page);
  await page.goto('http://127.0.0.1:3200/checkout');
  const pay = page.getByRole('button', { name: 'Pay 20% Advance (Demo)' }),
    bank = page.getByRole('button', { name: 'Open direct bank checkout' });
  await expect(pay).toHaveAccessibleDescription(/at least two characters/);
  await page
    .locator('summary')
    .filter({ hasText: 'All checkout checks' })
    .click();
  await page.getByLabel('Delivery address', { exact: true }).fill('Gate');
  await expect(pay).toHaveAccessibleDescription(/at least five characters/);
  await page.getByLabel('Saved Gates / Warehouses').selectOption(gate);
  await expect(pay).toHaveAccessibleDescription(
    /Seller: correct the listing packing declaration/,
  );
  await expect(bank).toHaveAccessibleDescription(/named delivery receiver/);
  const receiver = page.getByRole('region', {
    name: 'Delivery receiver confirmation',
  });
  await receiver
    .getByLabel('Receiver name', { exact: true })
    .fill('Controlled warehouse receiver');
  await receiver.getByLabel('Receiver phone (optional)').fill('9876543210');
  await receiver
    .getByRole('button', { name: 'Confirm receiver for this booking' })
    .click();
  await expect(pay).toBeDisabled();
  fail = false;
  await page
    .getByRole('button', { name: 'Refresh freight preview', exact: true })
    .click();
  await expect(pay).toBeEnabled();
  await expect(bank).toBeEnabled();
  expect(previews).toHaveLength(2);
  expect(previews[1]).toMatchObject({
    buyerBusinessId: buyer,
    items: [{ lotId: lot, quantity: 2 }],
    destination: { locationId: gate, version: 2 },
  });
  await pay.focus();
  await page.keyboard.press('Enter');
  const confirm = page.getByRole('button', {
    name: /Confirm simulated advance/,
  });
  await expect(confirm).toBeDisabled();
  await expect(confirm).toHaveAccessibleDescription(
    /tick the explicit consent/,
  );
  await page.getByRole('checkbox').check();
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Demo payment method').selectOption('rtgs');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await expect(confirm).toBeEnabled();
  expect(state.writes).toHaveLength(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath('advance-dialog.png') });
  const scan = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(
    scan.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(pay).toBeFocused();
  await pay.press('Enter');
  await expect(page.getByLabel('Demo payment method')).toHaveValue('');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByLabel('Demo payment method').selectOption('rtgs');
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: /Confirm simulated advance.*RTGS/ })
    .click();
  await expect(page).toHaveURL(`http://127.0.0.1:3200/orders/${order}`);
  expect(advances.bookings).toHaveLength(1);
  expect(advances.payments).toHaveLength(1);
  expect(advances.payments[0].body).toMatchObject({
    method: 'RTGS_SIMULATED',
    expectedOrderVersion: 4,
    expectedTotalMinor: '125000',
  });
});

test('Vendor Profile defaults and Order pickup/delivery corrections remain separate, normalized and party-scoped', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER', { contacts: true });
  await page.goto('http://127.0.0.1:3200/profile');
  const pickup = page.getByRole('region', { name: 'Business pickup contact' });
  await pickup.getByRole('button', { name: 'Set up pickup contact' }).click();
  await pickup.getByLabel('Operational contact name').fill('Future dispatcher');
  await pickup
    .getByLabel('Operational contact phone (optional)')
    .fill('9876543213');
  await pickup
    .getByRole('button', { name: 'Save pickup business contact' })
    .click();
  await expect(pickup.getByRole('status')).toContainText(
    'Contact saved and read back',
  );
  expect(state.contactWrites[0].body).toMatchObject({
    contactName: 'Future dispatcher',
    contactPhone: '+919876543213',
    expectedUpdatedAt: null,
  });
  await page.goto(`http://127.0.0.1:3200/orders/${order}/fulfilment`);
  await expandOrderSections(page);
  const contacts = page.getByRole('region', {
    name: 'Shipment operational contacts',
  });
  await expect(
    contacts.getByText('Name: Booked dispatcher', { exact: true }),
  ).toBeVisible();
  await expect(
    contacts.getByRole('button', { name: 'Edit booked delivery contact' }),
  ).toHaveCount(0);
  await contacts
    .getByRole('button', { name: 'Edit booked pickup contact' })
    .click();
  await contacts
    .getByLabel('Operational contact name')
    .fill('Today dispatcher');
  await contacts
    .getByLabel('Operational contact phone (optional)')
    .fill('9876543214');
  await contacts
    .getByRole('button', { name: 'Update booked pickup contact' })
    .click();
  await expect(
    contacts.getByText('Name: Today dispatcher', { exact: true }),
  ).toBeVisible();
  expect(state.defaults.get(seller + 'PICKUP')?.contact_name).toBe(
    'Future dispatcher',
  );
  await state.asBuyer();
  await expandOrderSections(page);
  await expect(
    contacts.getByRole('button', { name: 'Edit booked pickup contact' }),
  ).toHaveCount(0);
  await contacts
    .getByRole('button', { name: 'Edit booked delivery contact' })
    .click();
  await contacts.getByLabel('Operational contact name').fill('Today receiver');
  await contacts
    .getByLabel('Operational contact phone (optional)')
    .fill('+44 20 7946 0958');
  await contacts
    .getByRole('button', { name: 'Update booked delivery contact' })
    .click();
  await expect(
    contacts.getByText('Name: Today receiver', { exact: true }),
  ).toBeVisible();
  expect(state.contactWrites.at(-1)?.body).toMatchObject({
    contactPhone: '+442079460958',
    expectedVersion: 3,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact || ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('main *'))
        .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
        .map((e) => ({
          tag: e.tagName,
          text: e.textContent?.slice(0, 110),
          width: e.getBoundingClientRect().width,
          right: e.getBoundingClientRect().right,
        })),
    ),
  ).toEqual([]);
});
test('onboarding requires India mobile, saves both private defaults and retries a lost default reply without another business', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER', {
    contacts: true,
    onboarding: true,
    emailOnly: true,
  });
  await page.goto('http://127.0.0.1:3200/onboarding');
  await page
    .getByRole('textbox', { name: 'Your name (required)' })
    .fill('Setup Dispatcher');
  await page
    .getByRole('textbox', { name: 'Business name (required)' })
    .fill('Setup Traders');
  const phone = page.getByLabel('Business contact number (required)');
  await phone.fill('1234');
  await page.getByRole('button', { name: 'Continue to locations' }).click();
  await expect(
    page.getByText(/Enter a valid 10-digit Indian mobile/),
  ).toBeVisible();
  expect(state.writes).toHaveLength(0);
  await phone.fill('98765 43210');
  await page.getByRole('button', { name: 'Continue to locations' }).click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Controlled lost default response' }),
  ).toBeVisible();
  await expect(phone).toHaveValue('98765 43210');
  await page.getByRole('button', { name: 'Continue to locations' }).click();
  await expect(page).toHaveURL(/\/profile\?setup=gates$/);
  expect(
    state.writes.filter((w) => w.path === '/api/v1/businesses'),
  ).toHaveLength(1);
  expect(
    state.contactWrites.filter((w) => w.path.includes('/operation-contacts/')),
  ).toHaveLength(2);
  expect(state.defaults.get(seller + 'PICKUP')?.phone_e164).toBe(
    '+919876543210',
  );
  expect(state.defaults.get(seller + 'DELIVERY')?.phone_e164).toBe(
    '+919876543210',
  );
  await page
    .getByRole('link', { name: 'Manage profile & contacts', exact: true })
    .click();
  const account = page.getByRole('region', { name: 'Your account' });
  await expect(account).toContainText(
    'Account phone not set — sign-in uses email.',
  );
  const pickup = page.getByRole('region', { name: 'Business pickup contact' });
  const receiver = page.getByRole('region', {
    name: 'Business delivery contact',
  });
  await expect(
    pickup.getByText('+919876543210', { exact: true }),
  ).toBeVisible();
  await expect(
    receiver.getByText('+919876543210', { exact: true }),
  ).toBeVisible();
  await receiver.getByRole('button', { name: 'Edit delivery contact' }).click();
  await receiver.getByLabel('Operational contact name').fill('Future receiver');
  await receiver
    .getByLabel('Operational contact phone (optional)')
    .fill('98765 43212');
  await receiver
    .getByRole('button', { name: 'Save delivery business contact' })
    .click();
  await expect(receiver.getByRole('status')).toContainText(
    'Contact saved and read back',
  );
  await page.reload();
  await expect(
    receiver.getByText('+919876543212', { exact: true }),
  ).toBeVisible();
  await expect(
    pickup.getByText('+919876543210', { exact: true }),
  ).toBeVisible();
  await expect(account).toContainText(
    'Account phone not set — sign-in uses email.',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  const lot = '550e8400-e29b-41d4-a716-446655440041',
    gate = '550e8400-e29b-41d4-a716-446655440042';
  await page.route('**/api/v1/cart*', (route) =>
    guidanceReply(route, {
      data: {
        id: 'contact-cart',
        buyerBusinessId: seller,
        items: [
          {
            lot_id: lot,
            title: 'Controlled rice',
            unit_code: 'KG',
            seller_business_id: buyer,
            seller_business_name: 'Other supplier fixture',
            quantity: '2',
            asking_price_minor: '50000',
            available_qty: '10',
            minimum_order_qty: '1',
            status: 'PUBLISHED',
            origin_location: { city: 'Pune', address: 'Warehouse entrance' },
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/businesses/*/locations', (route) =>
    guidanceReply(route, {
      data: [
        {
          id: gate,
          business_id: seller,
          kind: 'DELIVERY_GATE',
          current_version: 2,
          confirmation_status: 'USER_CONFIRMED',
          label: 'Controlled receiver gate',
          city: 'Delhi',
          address_line: 'Controlled unloading entrance',
          latitude: '28.63',
          longitude: '77.22',
        },
      ],
    }),
  );
  await page.route('**/api/v1/checkout/freight-preview', (route) =>
    guidanceReply(
      route,
      {
        error: {
          code: 'PACKING_PROFILE_REQUIRED',
          message: 'Controlled preview blocker; no order should be created',
        },
      },
      409,
    ),
  );
  await page.goto('http://127.0.0.1:3200/checkout');
  await expect(page.getByLabel('Receiver name')).toHaveValue('Future receiver');
  await expect(page.getByLabel('Receiver phone (optional)')).toHaveValue(
    '+919876543212',
  );
  await page
    .getByRole('button', { name: 'Confirm receiver for this booking' })
    .click();
  await expect(
    page.getByText(/Confirmed for this booking: Future receiver/),
  ).toBeVisible();
  expect(state.writes.filter((w) => w.path === '/api/v1/orders')).toHaveLength(
    0,
  );
  // Defaults never rewrote the existing shipment snapshot.
  await page.goto(`http://127.0.0.1:3200/orders/${order}/fulfilment`);
  await expandOrderSections(page);
  await expect(
    page.getByText('Name: Booked dispatcher', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Name: Booked receiver', { exact: true }),
  ).toBeVisible();
});

test('shared contact controls recover from API errors, support keyboard edits and isolate Buyer/Seller business switches', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER', { contacts: true });
  state.defaults.set(seller + 'PICKUP', {
    contact_name: 'Controlled dispatcher',
    phone_e164: '+919000000001',
    phone_verification: 'UNVERIFIED',
    updated_at: '2026-12-12T00:00:00.123456Z',
  });
  state.defaults.set(buyer + 'DELIVERY', {
    contact_name: 'Controlled receiver',
    phone_e164: '+919000000002',
    phone_verification: 'UNVERIFIED',
    updated_at: '2026-12-12T00:00:00.123456Z',
  });
  let failRead = true,
    failSave = true;
  await page.route(
    `**/api/v1/businesses/${seller}/operation-contacts/PICKUP`,
    async (route) => {
      if (route.request().method() === 'GET' && failRead)
        return guidanceReply(
          route,
          {
            error: {
              code: 'UNAVAILABLE',
              message: 'Controlled contact lookup failure',
            },
          },
          503,
        );
      if (route.request().method() === 'PUT' && failSave)
        return guidanceReply(
          route,
          {
            error: {
              code: 'UNAVAILABLE',
              message: 'Controlled contact save failure',
            },
          },
          503,
        );
      return route.fallback();
    },
  );
  await page.goto('http://127.0.0.1:3200/profile');
  const pickup = page.getByRole('region', {
    name: 'Business pickup contact',
    exact: true,
  });
  await expect(pickup.getByRole('alert')).toContainText(
    'Controlled contact lookup failure',
  );
  await expect(
    pickup.getByText('Controlled dispatcher', { exact: true }),
  ).toHaveCount(0);
  await expect(
    pickup.getByRole('button', { name: 'Set up pickup contact' }),
  ).toHaveCount(0);
  await expect(pickup.getByRole('alert')).toHaveAttribute('data-slot', 'alert');
  failRead = false;
  const reload = pickup.getByRole('button', {
    name: 'Reload pickup contact and discard draft',
  });
  await reload.focus();
  await expect(reload).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    pickup.getByText('Controlled dispatcher', { exact: true }),
  ).toBeVisible();
  const contacts = page.getByRole('region', {
    name: 'Operational contacts',
    exact: true,
  });
  // Keyboard activation is asserted above; capture the existing unfocused visual baseline.
  await reload.blur();
  await page.evaluate(() => document.fonts.ready);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(contacts).toHaveScreenshot(
    'vendor-operational-contacts-desktop.png',
    {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      maxDiffPixelRatio: 0.01,
    },
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await contacts.evaluate((element) =>
    element.scrollIntoView({ block: 'center' }),
  );
  await expect(contacts).toHaveScreenshot(
    'vendor-operational-contacts-mobile.png',
    {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      maxDiffPixelRatio: 0.01,
    },
  );
  await pickup.getByRole('button', { name: 'Edit pickup contact' }).click();
  const name = pickup.getByLabel('Operational contact name'),
    phone = pickup.getByLabel('Operational contact phone (optional)');
  await name.fill('');
  await phone.fill('invalid');
  const save = pickup.getByRole('button', {
    name: 'Save pickup business contact',
  });
  await save.focus();
  await page.keyboard.press('Enter');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription(
    'Enter the operational contact’s name.',
  );
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
  await expect(phone).toHaveAccessibleDescription(
    /Use an India mobile or international phone number/,
  );
  await name.fill('Updated dispatcher');
  await phone.fill('90000 00003');
  await save.focus();
  await page.keyboard.press('Enter');
  await expect(pickup.getByRole('alert')).toContainText(
    'Controlled contact save failure',
  );
  await expect(name).toHaveValue('Updated dispatcher');
  await expect(phone).toHaveValue('90000 00003');
  expect(state.contactWrites).toHaveLength(0);
  failSave = false;
  await save.focus();
  await page.keyboard.press('Enter');
  await expect(pickup.getByRole('status')).toContainText(
    'Contact saved and read back',
  );
  expect(state.contactWrites).toHaveLength(1);
  await expect(phone).toHaveAttribute('data-slot', 'input');
  await expect(save).toHaveAttribute('data-slot', 'button');
  expect(
    (
      await new AxeBuilder({ page }).include('main').analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await state.asBuyer();
  await expandOrderSections(page);
  const delivery = page.getByRole('region', {
    name: 'Business delivery contact',
    exact: true,
  });
  await expect(
    delivery.getByText('Controlled receiver', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Business pickup contact', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Updated dispatcher', { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText('+919000000003', { exact: true })).toHaveCount(0);
  await delivery.getByRole('button', { name: 'Edit delivery contact' }).focus();
  await page.keyboard.press('Enter');
  await expect(delivery.getByLabel('Operational contact name')).toHaveValue(
    'Controlled receiver',
  );
  await expect(
    delivery.getByLabel('Operational contact phone (optional)'),
  ).toHaveValue('+919000000002');
  expect(state.contactWrites.map((w) => w.path)).toEqual([
    `/api/v1/businesses/${seller}/operation-contacts/PICKUP`,
  ]);
});

test('seller confirms server packing without retyping totals, preserves state on a capacity blocker, retries the same action and then obtains pickup code', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER', { both: true });
  await page.addInitScript(
    ({ user, seller }) => {
      const key = `vt:vendor:mode:${user}:${seller}`;
      if (!localStorage.getItem(key)) localStorage.setItem(key, 'BUYER');
    },
    { user, seller },
  );
  await page.route(`**/consignments/${cargo}/packing-plan`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          consignmentId: cargo,
          consignment_id: cargo,
          version: 1,
          status: 'SELLER_DECLARED_PLANNING',
          package_count: 4,
          gross_weight_kg_upper_bound: '120.000',
          volume_m3: '0.9600',
          has_partial_pack: true,
          lines: [
            {
              orderItemId: challenge,
              profileId: challenge,
              profileVersion: 2,
              quantity: '100',
              saleUnitCode: 'KG',
              unitsPerPack: '30',
              lengthMm: 1000,
              widthMm: 600,
              heightMm: 400,
              grossWeightGrams: 30000,
              stackable: false,
              packageType: 'sack',
            },
          ],
        },
      }),
    }),
  );
  const keys: string[] = [];
  await page.route(`**/consignments/${cargo}/ready`, async (route) => {
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length === 1)
      return route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'VEHICLE_INCOMPATIBLE',
            message:
              'Volume 0.96 m³ exceeds available capacity 0.5 m³ on route leg 1. Correct shipment packing or ask Fleet to reassign/replan.',
          },
        }),
      });
    return route.fallback();
  });
  await page.goto('http://127.0.0.1:3200/dashboard/seller');
  await expect(page.getByRole('button', { name: 'Selling' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.reload();
  await expect(page.getByRole('button', { name: 'Selling' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Buying' }).click();
  await expect(page).toHaveURL(/dashboard\?tab=buying$/);
  await expect(page.getByRole('button', { name: 'Buying' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Selling' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Orders & Freight', exact: true })
    .click();
  await page.getByRole('link', { name: 'Prepare pickup', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${order}(?:\\?|#|$)`));
  await expandOrderSections(page);
  await expect(
    page.getByRole('link', { name: 'Prepare cargo for pickup' }),
  ).toHaveCount(0);
  const profile = page.getByRole('region', {
    name: 'Profile packing readiness',
  });
  await expect(profile).toHaveCount(1);
  await expect(
    page
      .getByRole('region', { name: 'Saved packing planning totals' })
      .getByText(/4 outer packages/),
  ).toBeVisible();
  await expect(page.getByLabel('Measured weight (kg)')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Profile packing readiness"]')
        .analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('main *'))
        .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
        .map((e) => ({
          tag: e.tagName,
          text: e.textContent?.slice(0, 80),
          right: e.getBoundingClientRect().right,
        })),
    ),
  ).toEqual([]);
  await expect(profile).toHaveCount(1);
  const button = profile.getByRole('button', {
    name: 'Packed as shown · confirm readiness',
  });
  await expect(button).toBeDisabled();
  await profile.getByRole('checkbox').check();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Volume 0.96' }),
  ).toBeVisible();
  await expect(profile.getByRole('checkbox')).toBeChecked();
  await expect(button).toBeEnabled();
  await button.click();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Seller-confirmed profile allowances.' }),
  ).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
  expect(state.writes.filter((w) => w.path.endsWith('/ready'))).toHaveLength(1);
  await page
    .getByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
      exact: true,
    })
    .click();
  await expect(page.getByText('654321', { exact: true })).toBeVisible();
  expect(
    state.reads.filter((path) =>
      /freight-estimates|payment-readiness/.test(path),
    ),
  ).toEqual([]);
});

test('order detail issues the exact receipt PIN without email and reads Driver completion', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER');
  await page.goto(`http://127.0.0.1:3200/orders/${order}/fulfilment`);
  await expandOrderSections(page);
  await expect(
    page.getByRole('heading', {
      name: 'Prepare & hand over cargo',
      exact: true,
    }),
  ).toBeVisible();
  await state.asBuyer();
  await expandOrderSections(page);
  let delivered = false;
  await page.route(`**/api/v1/orders/${order}*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: order,
          public_ref: 'ORD-SIGNOFF-FIXTURE',
          buyer_business_id: buyer,
          status: delivered ? 'DELIVERED' : 'DELIVERY_PENDING_CONFIRMATION',
          goods_subtotal_minor: '10000',
          freight_total_minor: '1000',
          total_minor: '11000',
          advance_due_minor: '3000',
          items: [],
          consignments: [
            {
              id: cargo,
              order_id: order,
              seller_business_id: seller,
              status: delivered ? 'DELIVERED' : 'DELIVERY_PENDING_CONFIRMATION',
              delivery_receipt_ready: true,
              delivery_receipt_verified_at: delivered
                ? '2026-12-13T00:00:00Z'
                : null,
              version: 2,
              is_cargo_ready: true,
              origin: { city: 'Pune' },
              destination: { city: 'Mumbai' },
            },
          ],
          journey: [
            {
              consignmentId: cargo,
              trip: {
                id: trip,
                status: delivered ? 'COMPLETED' : 'IN_PROGRESS',
              },
            },
          ],
        },
      }),
    }),
  );
  const pinRequests: string[] = [];
  await page.route(
    `**/trips/${trip}/consignments/${cargo}/delivery-code`,
    async (route) => {
      expect(route.request().postDataJSON()).toEqual({});
      pinRequests.push(new URL(route.request().url()).pathname);
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            tripId: trip,
            consignmentId: cargo,
            code: '600123',
            expiresInSeconds: 300,
          },
        }),
      });
    },
  );
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  const panel = page.getByRole('region', { name: 'Pending delivery receipt' });
  await panel
    .getByRole('button', { name: /Generate delivery PIN|Replace delivery PIN/ })
    .click();
  await expect(panel.getByText('600123', { exact: true })).toBeVisible();
  await expect(panel.getByRole('checkbox')).toHaveCount(0);
  await expect(panel.getByLabel('Buyer email action code')).toHaveCount(0);
  expect(delivered).toBe(false);
  delivered = true; // Separate Driver-side verification, not a Buyer confirmation write.
  await panel
    .getByRole('button', { name: 'Refresh receipt status', exact: true })
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Verified delivery receipts' })
      .getByText('Receipt confirmed', { exact: true }),
  ).toBeVisible();
  expect(
    state.writes.filter(
      (w) =>
        w.path.includes('action-confirmations') ||
        w.path.endsWith('/confirm-delivery'),
    ),
  ).toEqual([]);
  expect(pinRequests).toEqual([
    `/api/v1/trips/${trip}/consignments/${cargo}/delivery-code`,
  ]);
});

async function receiptAssignmentFixture(
  page: Page,
  kind: 'missing' | 'ambiguous' | 'history',
) {
  const state = await fixture(page, 'CARRIER');
  await page.goto(`http://127.0.0.1:3200/orders/${order}/fulfilment`);
  await expandOrderSections(page);
  await expect(
    page.getByRole('heading', {
      name: 'Prepare & hand over cargo',
      exact: true,
    }),
  ).toBeVisible();
  await state.asBuyer();
  await expandOrderSections(page);
  const a = '550e8400-e29b-41d4-a716-446655440080',
    firstTrip = '550e8400-e29b-41d4-a716-446655440081',
    otherTrip = '550e8400-e29b-41d4-a716-446655440082',
    cancelled = '550e8400-e29b-41d4-a716-446655440083';
  let currentTrip = trip;
  await page.route(`**/api/v1/orders/${order}*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: order,
          public_ref: 'ORD-EXACT-TRIP',
          buyer_business_id: buyer,
          status: 'DELIVERY_PENDING_CONFIRMATION',
          goods_subtotal_minor: '10000',
          freight_total_minor: '1000',
          total_minor: '11000',
          advance_due_minor: '3000',
          items: [],
          consignments: [
            {
              id: a,
              order_id: order,
              seller_business_id: otherTrip,
              status: 'DELIVERED',
              origin: { city: 'Pune' },
              destination: { city: 'Mumbai' },
            },
            {
              id: cargo,
              order_id: order,
              seller_business_id: seller,
              status: 'DELIVERY_PENDING_CONFIRMATION',
              trip_id: firstTrip,
              delivery_receipt_ready: true,
              version: 2,
              is_cargo_ready: true,
              origin: { city: 'Pune' },
              destination: { city: 'Mumbai' },
            },
          ],
          journey: [
            {
              orderId: order,
              consignmentId: a,
              trip: { id: firstTrip, status: 'COMPLETED' },
            },
            ...(kind === 'missing'
              ? []
              : [
                  {
                    orderId: order,
                    consignmentId: cargo,
                    trip: { id: cancelled, status: 'CANCELLED' },
                  },
                  {
                    orderId: order,
                    consignmentId: cargo,
                    trip: { id: currentTrip, status: 'IN_PROGRESS' },
                  },
                ]),
            ...(kind === 'ambiguous'
              ? [
                  {
                    orderId: order,
                    consignmentId: cargo,
                    trip: { id: otherTrip, status: 'ACKNOWLEDGED' },
                  },
                ]
              : []),
          ],
        },
      }),
    }),
  );
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  return {
    state,
    otherTrip,
    setTrip: (id: string) => {
      currentTrip = id;
    },
  };
}
for (const kind of ['missing', 'ambiguous'] as const)
  test(`receipt blocks ${kind} exact trip without choosing another cargo or historical trip`, async ({
    page,
  }) => {
    const { state } = await receiptAssignmentFixture(page, kind);
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: "Refresh this delivery's assignment" }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', {
        name: /Generate delivery PIN|Replace delivery PIN/,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', {
        name: 'Request buyer email confirmation',
        exact: true,
      }),
    ).toHaveCount(0);
    expect(
      state.writes.filter((w) =>
        /delivery-code|confirm-delivery|action-confirmations/.test(w.path),
      ),
    ).toEqual([]);
  });
test('receipt ignores cancelled history and sends its code request only to the unique exact-cargo trip', async ({
  page,
}) => {
  await receiptAssignmentFixture(page, 'history');
  const targets: string[] = [];
  await page.route('**/trips/*/consignments/*/delivery-code', async (route) => {
    const path = new URL(route.request().url()).pathname;
    targets.push(path);
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          tripId: trip,
          consignmentId: cargo,
          code: '600123',
          expiresInSeconds: 300,
        },
      }),
    });
  });
  await page
    .getByRole('button', { name: /Generate delivery PIN|Replace delivery PIN/ })
    .click();
  await expect(page.getByText('600123', { exact: true })).toBeVisible();
  expect(targets).toEqual([
    `/api/v1/trips/${trip}/consignments/${cargo}/delivery-code`,
  ]);
});
test('late old-trip code is retired when the exact cargo is reassigned during issuance', async ({
  page,
}) => {
  const scope = await receiptAssignmentFixture(page, 'history');
  let release!: () => void;
  await page.route('**/trips/*/consignments/*/delivery-code', async (route) => {
    const old = route.request().url().includes(`/trips/${trip}/`);
    if (old)
      await new Promise<void>((done) => {
        release = done;
      });
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          tripId: old ? trip : scope.otherTrip,
          consignmentId: cargo,
          code: old ? '600123' : '654321',
          expiresInSeconds: 300,
        },
      }),
    });
  });
  const requested = page.waitForRequest(
    `**/trips/${trip}/consignments/${cargo}/delivery-code`,
  );
  await page
    .getByRole('button', { name: /Generate delivery PIN|Replace delivery PIN/ })
    .click();
  await requested;
  scope.setTrip(scope.otherTrip);
  const refreshed = page.waitForResponse(`**/api/v1/orders/${order}*`);
  await page
    .getByRole('button', { name: 'Refresh receipt status', exact: true })
    .click();
  await refreshed;
  await expect(
    page.getByText(/The selected delivery changed or is no longer pending/),
  ).toBeVisible();
  await page
    .getByRole('radio', { name: `Select delivery ${cargo}`, exact: true })
    .click();
  await expect(
    page.getByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).toBeEnabled();
  const oldResult = page.waitForResponse(
    `**/trips/${trip}/consignments/${cargo}/delivery-code`,
  );
  release();
  await oldResult;
  await expect(page.getByText('600123', { exact: true })).toHaveCount(0);
  await page
    .getByRole('button', { name: /Generate delivery PIN|Replace delivery PIN/ })
    .click();
  await expect(page.getByText('654321', { exact: true })).toBeVisible();
  await expect(page.getByText('600123', { exact: true })).toHaveCount(0);
});

test('buyer explicitly selects the second pending delivery, keeps its PIN on reorder and reads only that Driver completion', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER');
  await page.goto(`http://127.0.0.1:3200/orders/${order}/fulfilment`);
  await expandOrderSections(page);
  await expect(
    page.getByRole('heading', {
      name: 'Prepare & hand over cargo',
      exact: true,
    }),
  ).toBeVisible();
  await state.asBuyer();
  await expandOrderSections(page);
  const secondCargo = '550e8400-e29b-41d4-a716-446655440090';
  const secondTrip = '550e8400-e29b-41d4-a716-446655440091';
  let reversed = false,
    delivered = false;
  const targets: string[] = [];
  await page.route(`**/api/v1/orders/${order}*`, (route) => {
    const consignments = [
      {
        id: cargo,
        order_id: order,
        seller_business_id: seller,
        status: 'DELIVERY_PENDING_CONFIRMATION',
        version: 2,
        delivery_receipt_ready: false,
        origin: { city: 'Pune' },
        destination: { city: 'Mumbai', address: 'First gate' },
      },
      {
        id: secondCargo,
        order_id: order,
        seller_business_id: seller,
        status: delivered ? 'DELIVERED' : 'DELIVERY_PENDING_CONFIRMATION',
        version: 2,
        delivery_receipt_ready: true,
        delivery_receipt_verified_at: delivered ? '2026-12-13T00:00:00Z' : null,
        origin: { city: 'Pune' },
        destination: { city: 'Delhi', address: 'Second gate' },
      },
    ];
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: order,
          public_ref: 'ORD-MULTI-RECEIPT',
          buyer_business_id: buyer,
          status: 'DELIVERY_PENDING_CONFIRMATION',
          goods_subtotal_minor: '10000',
          freight_total_minor: '1000',
          total_minor: '11000',
          items: [],
          consignments: reversed ? consignments.reverse() : consignments,
          journey: [
            { consignmentId: cargo, trip: { id: trip, status: 'IN_PROGRESS' } },
            {
              consignmentId: secondCargo,
              trip: {
                id: secondTrip,
                status: delivered ? 'COMPLETED' : 'IN_PROGRESS',
              },
            },
          ],
        },
      }),
    });
  });
  await page.route('**/trips/*/consignments/*/delivery-code', async (route) => {
    const path = new URL(route.request().url()).pathname;
    targets.push(path);
    expect(path).toBe(
      `/api/v1/trips/${secondTrip}/consignments/${secondCargo}/delivery-code`,
    );
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          tripId: secondTrip,
          consignmentId: secondCargo,
          code: '600123',
          expiresInSeconds: 300,
        },
      }),
    });
  });
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  const panel = page.getByRole('region', { name: 'Pending delivery receipt' });
  await expect(panel.getByRole('radio')).toHaveCount(2);
  await expect(
    panel.getByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).toHaveCount(0);
  await panel
    .getByRole('radio', { name: `Select delivery ${cargo}`, exact: true })
    .focus();
  await page.keyboard.press('ArrowDown');
  await expect(
    panel.getByRole('radio', {
      name: `Select delivery ${secondCargo}`,
      exact: true,
    }),
  ).toBeChecked();
  await panel
    .getByRole('button', { name: /Generate delivery PIN|Replace delivery PIN/ })
    .click();
  await expect(panel.getByText('600123', { exact: true })).toBeVisible();
  reversed = true;
  await panel
    .getByRole('button', { name: 'Refresh receipt status', exact: true })
    .click();
  await expect(panel.getByText('600123', { exact: true })).toBeVisible();
  await expect(
    panel.getByRole('radio', {
      name: `Select delivery ${secondCargo}`,
      exact: true,
    }),
  ).toBeChecked();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Pending delivery receipt"]')
        .analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(
    await panel.evaluate((element) =>
      Array.from(element.querySelectorAll('*'))
        .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
        .map((e) => e.tagName),
    ),
  ).toEqual([]);
  expect(delivered).toBe(false);
  delivered = true;
  await panel
    .getByRole('button', { name: 'Refresh receipt status', exact: true })
    .click();
  await expect(
    panel.getByText(/The selected delivery changed or is no longer pending/),
  ).toBeVisible();
  await expect(panel.getByRole('radio')).toHaveCount(1);
  await expect(panel.getByRole('radio')).not.toBeChecked();
  await expect(panel.getByText('600123', { exact: true })).toHaveCount(0);
  expect(targets).toEqual([
    `/api/v1/trips/${secondTrip}/consignments/${secondCargo}/delivery-code`,
  ]);
  expect(
    state.writes.filter(
      (w) =>
        w.path.includes('action-confirmations') ||
        w.path.endsWith('/confirm-delivery'),
    ),
  ).toEqual([]);
});

test('seller financial views never mix goods with whole-order receipts; buyer simulation readback remains separate from direct-bank records', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER', { both: true });
  const sibling = '550e8400-e29b-41d4-a716-446655440095';
  const scopes: string[] = [];
  await page.route(`**/api/v1/orders/${order}*`, async (route) => {
    const selected = new URL(route.request().url()).searchParams.get(
      'businessId',
    );
    expect([seller, buyer]).toContain(selected);
    scopes.push(selected!);
    const isBuyer = selected === buyer;
    const consignments = [
      {
        id: cargo,
        order_id: order,
        seller_business_id: seller,
        seller_business_name: 'Seller A',
        status: 'DELIVERED',
        goods_subtotal_minor: '20000',
        freight_total_minor: '0',
        total_minor: '20000',
        origin: { city: 'Pune' },
        destination: { city: 'Delhi' },
        items: [],
      },
    ];
    if (isBuyer)
      consignments.push({
        id: sibling,
        order_id: order,
        seller_business_id: '550e8400-e29b-41d4-a716-446655440096',
        seller_business_name: 'Seller B',
        status: 'DELIVERED',
        goods_subtotal_minor: '180000',
        freight_total_minor: '10000',
        total_minor: '190000',
        origin: { city: 'Pune' },
        destination: { city: 'Delhi' },
        items: [],
      });
    const record = {
      id: challenge,
      purpose: 'ADVANCE',
      method: 'NEFT_SIMULATED',
      status: 'SUCCEEDED_DEMO',
      demo: true,
      amount_minor: '80000',
      transaction_reference: 'PRIVATE-WHOLE-ORDER',
      created_at: '2026-12-12T00:00:00Z',
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: order,
          public_ref: 'ORD-PAYMENT-SCOPE',
          buyer_business_id: buyer,
          buyer_business_name: 'Buyer fixture',
          status: 'DELIVERED',
          financialScope: isBuyer ? 'BUYER_ORDER' : 'SELLER_GOODS',
          goods_subtotal_minor: isBuyer ? '200000' : '20000',
          freight_total_minor: isBuyer ? '10000' : '0',
          total_minor: isBuyer ? '210000' : '20000',
          advance_due_minor: isBuyer ? '42000' : null,
          paymentSummary: isBuyer
            ? {
                basis: 'SIMULATION_ONLY',
                state: 'AVAILABLE',
                totalMinor: '210000',
                advanceDueMinor: '42000',
                scheduledBalanceMinor: '168000',
                recordedAdvanceMinor: '80000',
                recordedBalanceMinor: null,
                remainingMinor: '130000',
                balanceDueMinor: '130000',
              }
            : null,
          paymentRecords: isBuyer ? [record] : [],
          advancePaymentRecord: isBuyer ? record : null,
          balancePaymentRecord: null,
          items: [],
          consignments,
          journey: [],
        },
      }),
    });
  });
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  const ledger = page.getByRole('region', { name: 'Order financial scope' });
  await expect(ledger.getByText('Seller goods receivable')).toBeVisible();
  await expect(ledger.getByText('\u20b9200', { exact: true })).toBeVisible();
  await expect(
    ledger.getByText(/Seller payment allocation and balance are unavailable/),
  ).toBeVisible();
  await expect(page.getByText(/PRIVATE-WHOLE-ORDER/)).toHaveCount(0);
  await expect(
    page.getByRole('button', {
      name: /Record simulated balance|Settle Balance/,
    }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Order summary', exact: true })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Seller goods receivable')).toBeVisible();
  await expect(dialog.getByText(/PRIVATE-WHOLE-ORDER/)).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await state.asBuyer();
  await expandOrderSections(page);
  await expect(ledger.getByText('Buyer whole-order totals')).toBeVisible();
  await expect(ledger.getByText('\u20b91,300', { exact: true })).toBeVisible();
  await expect(ledger.getByText(/PRIVATE-WHOLE-ORDER/)).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: 'Record simulated balance \u20b91,300',
      exact: true,
    }),
  ).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Order financial scope"]')
        .analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  expect(scopes).toContain(seller);
  expect(scopes).toContain(buyer);
  expect(
    state.writes.filter((w) => w.path.includes('payments/demo')),
  ).toHaveLength(0);
});

test('seller withheld freight and buyer unknown, estimated, accepted zero and cancelled components stay distinct in detail and print', async ({
  page,
}) => {
  const scope = await fixture(page, 'CARRIER', { both: true });
  let state: 'UNKNOWN' | 'ESTIMATED' | 'ACCEPTED' | 'NOT_REQUIRED' = 'UNKNOWN';
  const amount = () =>
    state === 'UNKNOWN' || state === 'NOT_REQUIRED' ? null : '0';
  await page.route(`**/api/v1/orders/${order}*`, async (route) => {
    const selected = new URL(route.request().url()).searchParams.get(
      'businessId',
    );
    const isBuyer = selected === buyer;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: order,
          public_ref: 'ORD-FREIGHT-STATES',
          buyer_business_id: buyer,
          status: 'CONFIRMED',
          financialScope: isBuyer ? 'BUYER_ORDER' : 'SELLER_GOODS',
          goods_subtotal_minor: '10000',
          charges_minor: '0',
          total_minor: '10000',
          freight_total_minor: isBuyer && state === 'ACCEPTED' ? '0' : null,
          freightView: isBuyer
            ? { state, amountMinor: amount() }
            : { state: 'WITHHELD', amountMinor: null },
          landedTotalMinor: isBuyer && state === 'ACCEPTED' ? '10000' : null,
          advance_due_minor: isBuyer ? '2000' : null,
          paymentSummary: null,
          paymentRecords: [],
          items: [],
          journey: [],
          consignments: [
            {
              id: cargo,
              order_id: order,
              seller_business_id: seller,
              seller_business_name: 'Seller fixture',
              status: state === 'NOT_REQUIRED' ? 'CANCELLED' : 'READY',
              goods_subtotal_minor: '10000',
              freight_total_minor: isBuyer && state === 'ACCEPTED' ? '0' : null,
              total_minor: !isBuyer || state === 'ACCEPTED' ? '10000' : null,
              freightView: isBuyer
                ? {
                    state,
                    amountMinor: amount(),
                    estimateId: amount() !== null ? 'quote-fixture' : null,
                  }
                : { state: 'WITHHELD', amountMinor: null, estimateId: null },
              origin: { city: 'Pune' },
              destination: { city: 'Delhi' },
              items: [],
            },
          ],
        },
      }),
    });
  });
  await page.route(`**/api/v1/orders/${order}/payment-readiness`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          orderId: order,
          goodsSubtotalMinor: '10000',
          freightTotalMinor: '0',
          totalMinor: '10000',
          freightByConsignment:
            state === 'NOT_REQUIRED'
              ? []
              : [
                  {
                    consignmentId: cargo,
                    state,
                    amountMinor: amount(),
                    estimateId: amount() !== null ? 'quote-fixture' : null,
                  },
                ],
        },
      }),
    }),
  );
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  const ledger = page.getByRole('region', { name: 'Order financial scope' });
  await expect(ledger.getByText('Freight withheld — buyer-only')).toBeVisible();
  await expect(
    ledger.getByText(/Accepted freight|Estimated freight|0.00/),
  ).toHaveCount(0);
  await scope.asBuyer();
  for (const next of [
    'UNKNOWN',
    'ESTIMATED',
    'ACCEPTED',
    'NOT_REQUIRED',
  ] as const) {
    state = next;
    await page.reload();
    const label =
      next === 'UNKNOWN'
        ? 'Freight unknown — refresh cost components'
        : next === 'ESTIMATED'
          ? 'Estimated freight: \u20b90.00 · Proposal only; not accepted.'
          : next === 'ACCEPTED'
            ? 'Accepted freight: \u20b90.00'
            : 'No active freight component';
    await expect(ledger.getByText(label, { exact: true })).toBeVisible();
    const total = ledger
      .getByText('Accepted landed total:', { exact: true })
      .locator('..');
    await expect(total).toContainText(
      next === 'ACCEPTED' ? '\u20b9100' : 'Unavailable',
    );
    await page
      .getByRole('button', { name: 'Order summary', exact: true })
      .first()
      .click();
    await expect(
      page.getByRole('dialog').getByText(label, { exact: true }),
    ).toBeVisible();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close', exact: true })
      .click();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Order financial scope"]')
        .analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
});

test('current assignment uses exact journey identity, survives incomplete display and retires reassigned history', async ({
  page,
}) => {
  await fixture(page, 'CARRIER');
  const assignmentId = '550e8400-e29b-41d4-a716-446655440070';
  let state = 'PENDING_ACK';
  const forbiddenReads: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/v1\/(drivers|vehicles)(?:[/?]|$)/.test(request.url()))
      forbiddenReads.push(request.url());
  });
  await page.route(`**/api/v1/orders/${order}*`, async (route) => {
    if (new URL(route.request().url()).pathname !== `/api/v1/orders/${order}`)
      return route.fallback();
    const record = {
      id: assignmentId,
      trip_id: trip,
      driver_id: '550e8400-e29b-41d4-a716-446655440071',
      vehicle_id: '550e8400-e29b-41d4-a716-446655440072',
      status:
        state === 'PENDING_ACK'
          ? state
          : state === 'COMPLETED'
            ? state
            : 'ACKNOWLEDGED',
      driver_name: state === 'ID_ONLY' ? null : 'Current assignment Driver',
      vehicle_registration: state === 'ID_ONLY' ? null : 'RJ14AB1234',
    };
    const retired = {
      ...record,
      id: '550e8400-e29b-41d4-a716-446655440073',
      status: 'REPLACED',
      driver_name: 'Retired Driver',
      vehicle_registration: 'RJ14ZZ9999',
    };
    const rows =
      state === 'UNASSIGNED'
        ? []
        : state === 'CANCELLED'
          ? [retired]
          : state === 'AMBIGUOUS'
            ? [record, { ...record, id: retired.id }]
            : [retired, record];
    const assignment = ['UNASSIGNED', 'CANCELLED', 'AMBIGUOUS'].includes(state)
      ? null
      : record;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: order,
          public_ref: 'ORD-ASSIGNMENT',
          buyer_business_id: buyer,
          status: state === 'COMPLETED' ? 'DELIVERED' : 'CONFIRMED',
          goods_subtotal_minor: '0',
          total_minor: '0',
          items: [],
          consignments: [
            {
              id: cargo,
              seller_business_id: seller,
              status: state === 'COMPLETED' ? 'DELIVERED' : 'ASSIGNED',
              version: 2,
              goods_subtotal_minor: '0',
              items: [],
              origin: { city: 'Pune' },
              destination: { city: 'Delhi' },
              assigned_truck: 'STALE-FLAT',
              assigned_driver_name: 'Stale Driver',
              assigned_driver_phone: '+919876543210',
            },
          ],
          journey: [
            {
              orderId: order,
              consignmentId: cargo,
              tripResolution: { state: 'RESOLVED', tripId: trip },
              trip: {
                id: trip,
                status: state === 'COMPLETED' ? 'COMPLETED' : 'AWAITING_ACK',
                assignment,
                assignmentHistory: rows,
                assignmentResolution:
                  state === 'ID_ONLY' || state === 'ACKNOWLEDGED'
                    ? 'ACKNOWLEDGED'
                    : state,
                milestones: [],
                loadEvents: [],
              },
            },
          ],
        },
      }),
    });
  });
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  const panel = page.getByRole('region', { name: 'Transport assignment' });
  await expect(
    panel.getByText(/awaiting Driver acknowledgement/),
  ).toBeVisible();
  await expect(panel.getByText('RJ14AB1234')).toBeVisible();
  for (const next of [
    'ID_ONLY',
    'ACKNOWLEDGED',
    'CANCELLED',
    'AMBIGUOUS',
    'UNASSIGNED',
    'COMPLETED',
  ]) {
    state = next;
    await panel.getByRole('button', { name: 'Refresh assignment' }).click();
    const label =
      next === 'ID_ONLY'
        ? 'Assignment recorded; details unavailable'
        : next === 'ACKNOWLEDGED'
          ? 'Assignment acknowledged'
          : next === 'CANCELLED'
            ? 'Assignment cancelled or retired · no current assignment'
            : next === 'AMBIGUOUS'
              ? 'Assignment unclear · refresh or contact support'
              : next === 'UNASSIGNED'
                ? 'Awaiting assignment'
                : 'Assignment completed';
    await expect(panel.getByText(label, { exact: true })).toBeVisible();
    await expect(
      panel.getByText(
        /Stale Driver|STALE-FLAT|Retired Driver|RJ14ZZ9999|9876543210/,
      ),
    ).toHaveCount(0);
    if (['CANCELLED', 'AMBIGUOUS', 'UNASSIGNED'].includes(next))
      await expect(panel.getByText('Current assignment Driver')).toHaveCount(0);
  }
  expect(forbiddenReads).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Transport assignment"]')
        .analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
});

test('pickup stays on Order Details, reload preserves only server cooldown, and old links retain delivery surfaces', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER');
  await page.goto(
    `http://127.0.0.1:3200/orders/${order}/fulfilment#cargo-${cargo}`,
  );
  const deep = page.getByRole('link', {
    name: 'Prepare & hand over cargo on Order Details',
  });
  await expect(deep).toHaveAttribute(
    'href',
    `/orders/${order}#pickup-${cargo}`,
  );
  await expect(
    page.getByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
    }),
  ).toHaveCount(0);
  await deep.click();
  await expect(page).toHaveURL(new RegExp(`/orders/${order}#pickup-${cargo}$`));
  const panel = page.getByRole('region', { name: 'Prepare & hand over cargo' });
  await panel
    .getByRole('button', {
      name: 'Use actual measured totals instead (legacy capacity units)',
    })
    .click();
  for (const [label, value] of [
    ['Measured weight (kg)', '200'],
    ['Measured volume (m³)', '2'],
    ['Actual package count', '10'],
    ['Measured package equivalents', '10'],
  ])
    await panel.getByLabel(label, { exact: true }).fill(value);
  await panel.getByLabel(/I measured this cargo/).check();
  await panel
    .getByRole('button', { name: 'Confirm cargo staged and ready' })
    .click();
  await expect(
    panel.getByText(/Cargo staged and ready at the booked pickup gate/),
  ).toBeVisible();
  const generate = panel.getByRole('button', {
    name: 'Generate Driver pickup PIN',
  });
  await expect(generate).toBeEnabled();
  expect(
    state.writes.filter((w) => w.path.endsWith('/pickup-code')),
  ).toHaveLength(0);
  await generate.dblclick();
  await expect(panel.getByText('654321', { exact: true })).toBeVisible();
  expect(
    state.writes.filter((w) => w.path.endsWith('/pickup-code')),
  ).toHaveLength(1);
  await page.reload();
  await expect(
    panel.getByText(/A pickup PIN is active, but its secret is not stored/),
  ).toBeVisible();
  await expect(page.getByText('654321', { exact: true })).toHaveCount(0);
  await expect(
    panel.getByRole('button', { name: 'Reissue Driver pickup PIN' }),
  ).toBeDisabled();
  expect(
    state.writes.filter((w) => w.path.endsWith('/pickup-code')),
  ).toHaveLength(1);
  state.advancePickup(301000);
  await panel
    .getByRole('button', { name: 'Refresh pickup prerequisites' })
    .click();
  await expect(panel.getByText(/previous pickup PIN expired/)).toBeVisible();
  const reissue = panel.getByRole('button', {
    name: 'Reissue Driver pickup PIN',
  });
  await expect(reissue).toBeEnabled();
  await reissue.click();
  await expect(panel.getByText('654322', { exact: true })).toBeVisible();
  expect(
    state.writes.filter((w) => w.path.endsWith('/pickup-code')),
  ).toHaveLength(2);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Prepare & hand over cargo"]')
        .analyze()
    ).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
});

// Controlled HTTP fixtures exercise the real production Vendor build and service adapters.
async function advanceRoutes(
  page: Page,
  options: { lost?: boolean; historical?: boolean } = {},
) {
  let paid = false,
    changed = false;
  const payments: { body: any; key?: string }[] = [],
    bookings: unknown[] = [];
  const readiness = () => ({
    orderId: order,
    status: paid ? 'CONFIRMED' : 'PLACED',
    orderVersion: changed ? 5 : 4,
    advanceSchedule: options.historical
      ? 'LEGACY_GOODS_20_FREIGHT_FULL'
      : 'UPFRONT_20_TOTAL',
    requiresCheckoutConsent: !options.historical,
    goodsSubtotalMinor: '100000',
    freightTotalMinor: changed ? '30000' : '25000',
    totalMinor: changed ? '130000' : '125000',
    advanceDueMinor: options.historical ? '45000' : changed ? '26000' : '25000',
    missingFreightConsignmentIds: [],
    freightByConsignment: [
      {
        consignmentId: cargo,
        state: 'ESTIMATED',
        estimateId: challenge,
        amountMinor: changed ? '30000' : '25000',
      },
    ],
    canPayAdvance: !paid,
  });
  await page.route(`**/api/v1/orders/${order}*`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path !== `/api/v1/orders/${order}`) return route.fallback();
    return guidanceReply(route, {
      data: {
        id: order,
        public_ref: 'ORD-ADVANCE-FIXTURE',
        buyer_business_id: buyer,
        financialScope: 'BUYER_ORDER',
        status: paid ? 'CONFIRMED' : 'PLACED',
        version: changed ? 5 : 4,
        goods_subtotal_minor: '100000',
        freight_total_minor: '25000',
        total_minor: '125000',
        advance_due_minor: options.historical ? '45000' : '25000',
        advance_schedule: readiness().advanceSchedule,
        consignments: [
          {
            id: cargo,
            order_id: order,
            seller_business_id: seller,
            status: 'DRAFT',
            origin: { city: 'Pune' },
            destination: { city: 'Delhi' },
          },
        ],
        items: [],
        journey: [],
        advancePaymentRecord: null,
      },
    });
  });
  await page.route('**/api/v1/orders', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    bookings.push(route.request().postDataJSON());
    return guidanceReply(route, { data: { id: order } }, 201);
  });
  await page.route('**/payment-readiness', (route) =>
    guidanceReply(route, { data: readiness() }),
  );
  await page.route('**/freight-estimates', (route) =>
    guidanceReply(route, {
      data: [
        {
          id: challenge,
          consignment_id: cargo,
          amount_minor: readiness().freightTotalMinor,
          source: 'PLATFORM_TARIFF',
          accepted_at: null,
          superseded_at: null,
        },
      ],
    }),
  );
  await page.route('**/payments/demo', (route) => {
    if (route.request().method() === 'OPTIONS')
      return guidanceReply(route, null);
    const body = route.request().postDataJSON();
    payments.push({ body, key: route.request().headers()['idempotency-key'] });
    if (options.lost && payments.length === 1) return route.abort('failed');
    paid = true;
    return guidanceReply(
      route,
      {
        data: {
          id: trip,
          purpose: 'ADVANCE',
          method: body.method,
          status: 'SUCCEEDED_DEMO',
          amount_minor: readiness().advanceDueMinor,
          transaction_reference: 'DEMO-BROWSER-ADVANCE',
          created_at: '2026-12-12T00:00:00Z',
        },
      },
      201,
    );
  });
  return {
    payments,
    bookings,
    changePrice: () => {
      changed = true;
    },
  };
}

test('existing-order shared advance rejects stale consent, resets on cancel and confirms the selected UPI method once', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER'),
    advances = await advanceRoutes(page);
  await page.goto('http://127.0.0.1:3200/profile');
  await state.asBuyer();
  await expandOrderSections(page);
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  const open = page.getByRole('button', { name: 'Pay 20% Advance (Demo)' });
  await expect(open).toBeEnabled();
  await open.click();
  await page.getByLabel('Demo payment method').selectOption('upi');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(open).toBeFocused();
  expect(advances.payments).toHaveLength(0);
  await open.click();
  await page.mouse.click(10, 10);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(open).toBeFocused();
  expect(advances.payments).toHaveLength(0);
  await open.click();
  await expect(page.getByLabel('Demo payment method')).toHaveValue('');
  await page.getByLabel('Demo payment method').selectOption('upi');
  await page.getByRole('checkbox').check();
  advances.changePrice();
  await page.getByRole('button', { name: /Confirm simulated advance/ }).click();
  await expect(
    page.getByRole('dialog').getByText(/current order price changed/),
  ).toBeVisible();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await expect(page.getByRole('dialog').getByText('₹1,300.00')).toBeVisible();
  expect(advances.payments).toHaveLength(0);
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: /Confirm simulated advance.*UPI/ })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(advances.payments).toHaveLength(1);
  expect(advances.bookings).toHaveLength(0);
  expect(advances.payments[0].body).toMatchObject({
    method: 'UPI_SIMULATED',
    expectedOrderVersion: 5,
    expectedTotalMinor: '130000',
  });
  await expect(open).toHaveCount(0);
});

test('historical existing-order NEFT advance preserves its amount and reconciles an unknown outcome with the same key on mobile', async ({
  page,
}) => {
  const state = await fixture(page, 'CARRIER'),
    advances = await advanceRoutes(page, { lost: true, historical: true });
  await page.goto('http://127.0.0.1:3200/profile');
  await state.asBuyer();
  await expandOrderSections(page);
  await page.goto(`http://127.0.0.1:3200/orders/${order}`);
  await expandOrderSections(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole('button', { name: 'Simulate advance (no real money)' })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('₹450.00', { exact: true })).toBeVisible();
  await expect(dialog.getByText('₹800.00', { exact: true })).toBeVisible();
  await expect(dialog.getByText(/not recalculated as 20%/)).toBeVisible();
  await page.getByLabel('Demo payment method').selectOption('neft');
  await page.getByRole('checkbox').check();
  await page.screenshot({ path: test.info().outputPath('advance-dialog.png') });
  const scan = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(
    scan.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  await page
    .getByRole('button', { name: /Confirm simulated advance.*NEFT/ })
    .click();
  await expect(
    dialog.getByText(/original NEFT request may have/),
  ).toBeVisible();
  await expect(page.getByLabel('Demo payment method')).toBeDisabled();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: /Retry original simulated advance.*NEFT/ })
    .click();
  await expect(dialog).toHaveCount(0);
  expect(advances.payments).toHaveLength(2);
  expect(advances.bookings).toHaveLength(0);
  expect(advances.payments[1]).toEqual(advances.payments[0]);
  expect(advances.payments[0].body).toEqual({
    purpose: 'ADVANCE',
    method: 'NEFT_SIMULATED',
  });
});

for (const width of [1280, 390])
  test(`Buyer approves split allocations before advance, safely replays a lost reply and restores the original gate (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const state = await fixture(page, 'CARRIER', { preAdvance: true });
    const gateIds = [
        '550e8400-e29b-41d4-a716-446655440011',
        '550e8400-e29b-41d4-a716-446655440012',
      ],
      line = '550e8400-e29b-41d4-a716-446655440013';
    let savedPlan: any = null,
      resourceVersion = 2,
      firstReply = true;
    const writes: { body: any; key?: string }[] = [],
      deletes: any[] = [];
    const gates = gateIds.map((id, i) => ({
      id,
      business_id: buyer,
      kind: 'DELIVERY_GATE',
      current_version: 1,
      confirmation_status: 'USER_CONFIRMED',
      label: `Gate ${i + 1}`,
      address_line: `Buyer gate ${i + 1}`,
    }));
    await page.route(`**/api/v1/businesses/${buyer}/locations`, (route) =>
      guidanceReply(route, { data: gates }),
    );
    await page.route(
      `**/api/v1/consignments/${cargo}/split-plan`,
      async (route) => {
        const method = route.request().method();
        if (method === 'OPTIONS') return guidanceReply(route, {});
        if (method === 'GET')
          return guidanceReply(route, {
            data: {
              consignmentId: cargo,
              orderId: order,
              buyerBusinessId: buyer,
              orderVersion: resourceVersion,
              consignmentVersion: resourceVersion,
              latestPlanVersion: savedPlan ? 1 : deletes.length ? 1 : 0,
              orderStatus: 'PLACED',
              weightKg: '100.000',
              volumeM3: '1.000000',
              packageCount: 10,
              items: [
                {
                  orderItemId: line,
                  quantity: '100.0000',
                  title: 'Rice',
                  unitCode: 'KG',
                },
              ],
              plan: savedPlan,
              editable: true,
            },
          });
        if (method === 'DELETE') {
          deletes.push(route.request().postDataJSON());
          savedPlan = null;
          resourceVersion++;
          state.advanceVersion();
          return guidanceReply(route, {
            data: {
              consignmentId: cargo,
              plan: null,
              freightReapprovalRequired: true,
            },
          });
        }
        const body = route.request().postDataJSON();
        writes.push({
          body,
          key: route.request().headers()['idempotency-key'],
        });
        if (!savedPlan) {
          savedPlan = {
            id: challenge,
            consignmentId: cargo,
            version: 1,
            approvedAt: '2026-12-12T00:00:00Z',
            drops: body.drops.map((d: any, i: number) => ({
              id: gateIds[i],
              sequence: i,
              address: {
                address: `Buyer gate ${i + 1}`,
                city: 'Mumbai',
                sourceLocationId: gateIds[i],
                sourceLocationVersion: 1,
              },
              plannedWeightKg: d.plannedWeightKg,
              plannedVolumeM3: d.plannedVolumeM3,
              plannedPackageCount: d.plannedPackageCount,
              items: d.items,
            })),
          };
          resourceVersion++;
          state.advanceVersion();
        }
        if (firstReply) {
          firstReply = false;
          return route.abort('failed');
        }
        return guidanceReply(
          route,
          { data: { plan: savedPlan, freightReapprovalRequired: true } },
          201,
        );
      },
    );
    await page.goto('http://127.0.0.1:3200/profile');
    await state.asBuyer();
    await expandOrderSections(page);
    await page.goto(`http://127.0.0.1:3200/orders/${order}`);
    await expandOrderSections(page);
    const panel = page.getByRole('region', { name: 'Split delivery plans' });
    await panel
      .getByRole('button', { name: 'Plan multiple delivery gates' })
      .click();
    for (const [i, quantity, volume, packages] of [
      [1, '40', '0.4', '4'],
      [2, '60', '0.6', '6'],
    ] as const) {
      await panel
        .getByLabel(`Drop ${i} gate`, { exact: true })
        .selectOption(gateIds[i - 1]);
      await panel
        .getByLabel(`Drop ${i} weight`, { exact: true })
        .fill(quantity);
      await panel.getByLabel(`Drop ${i} volume`, { exact: true }).fill(volume);
      await panel
        .getByLabel(`Drop ${i} packages`, { exact: true })
        .fill(packages);
      await panel
        .getByLabel(`Drop ${i} item 1`, { exact: true })
        .fill(quantity);
    }
    await panel
      .getByRole('checkbox', { name: /I approve this complete gate/ })
      .check();
    const approve = panel.getByRole('button', {
      name: 'Approve complete split plan',
    });
    await approve.click();
    await expect.poll(() => writes.length).toBe(1);
    await expect(approve).toBeEnabled();
    await approve.click();
    await expect(
      panel.getByRole('button', { name: 'Edit approved split plan' }),
    ).toBeVisible();
    expect(writes).toHaveLength(2);
    expect(writes[1]).toEqual(writes[0]);
    expect(writes[0].body).toMatchObject({
      expectedOrderVersion: 2,
      expectedConsignmentVersion: 2,
      expectedPlanVersion: 0,
      approved: true,
      drops: [
        {
          location: { locationId: gateIds[0], version: 1 },
          plannedWeightKg: '40',
          plannedPackageCount: 4,
        },
        {
          location: { locationId: gateIds[1], version: 1 },
          plannedWeightKg: '60',
          plannedPackageCount: 6,
        },
      ],
    });
    const scan = await new AxeBuilder({ page })
      .include('[aria-label="Split delivery plans"]')
      .analyze();
    expect(
      scan.violations.filter((v) =>
        ['critical', 'serious'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
    await panel
      .getByRole('checkbox', { name: /I approve restoring the original/ })
      .check();
    await panel
      .getByRole('button', {
        name: 'Remove split plan and restore original gate',
      })
      .click();
    await expect(
      panel.getByRole('button', { name: 'Plan multiple delivery gates' }),
    ).toBeVisible();
    expect(deletes).toEqual([
      {
        expectedOrderVersion: 3,
        expectedConsignmentVersion: 3,
        expectedPlanVersion: 1,
        approved: true,
      },
    ]);
  });

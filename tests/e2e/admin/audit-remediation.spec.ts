import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const id = '11111111-1111-4111-8111-111111111111',
  business = '22222222-2222-4222-8222-222222222222';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=',
  'base64',
);
async function fixture(page: Page) {
  const state = {
    role: 'SUPER_ADMIN',
    actor: 'controlled-admin',
    expired: false,
    logoutFails: true,
    failCases: false,
    hold: undefined as Promise<void> | undefined,
    meReads: 0,
    noteAttempts: [] as { key: string | null; body: unknown }[],
    notes: [] as object[],
    ratingVersion: 1,
    staffKeys: new Set<string>(),
    staffAttempts: [] as { key: string | undefined; body: unknown }[],
    loseRating: false,
    ratingAttempts: [] as { key: string | undefined; body: unknown }[],
    ratingKeys: new Set<string>(),
    ratingStatus: 'PUBLISHED',
    decisionCalls: [] as object[],
    ewayStatus: 'PARTY_SUPPLIED',
  };
  await page.route('https://aqziacloliklfqxvtzjj.supabase.co/storage/**', (r) =>
    r.fulfill({ status: 200, contentType: 'image/png', body: png }),
  );
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      path = u.pathname.replace('/api/v1/platform', '');
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (u.pathname === '/api/auth/sign-out')
      return reply(
        { success: !state.logoutFails },
        state.logoutFails ? 503 : 200,
      );
    if (path === '/me') {
      state.meReads++;
      if (state.hold) await state.hold;
      if (state.expired)
        return reply(
          { error: { code: 'UNAUTHENTICATED', message: 'Expired' } },
          401,
        );
      return reply({
        data: {
          userId: state.actor,
          email: 'approved@example.test',
          role: state.role,
        },
      });
    }
    if (path === '/overview') {
      if (state.expired)
        return reply(
          { error: { code: 'UNAUTHENTICATED', message: 'Expired' } },
          401,
        );
      return reply({
        data: {
          checkedAt: new Date().toISOString(),
          worker: { lastCompletedAt: new Date().toISOString(), stale: false },
          jobs: { pending: 2, failed: 1 },
          outbox: { pending: 3, dead_lettered: 1 },
          cases: { support_open: 1, dispute_open: 0, incident_open: 0 },
        },
      });
    }
    if (path === '/cases')
      return state.failCases
        ? reply({ error: { message: 'New filter failed' } }, 503)
        : reply({
            data: [
              {
                id,
                kind: 'SUPPORT',
                title: 'Business A support',
                status: 'OPEN',
                business_id: business,
                business_ref: 'BIZ-A',
                created_at: new Date().toISOString(),
                assigned_to: null,
              },
            ],
            nextOffset: null,
          });
    if (path === `/cases/SUPPORT/${id}/triage`) {
      const key = req.headers()['idempotency-key'] ?? null,
        body = req.postDataJSON();
      state.noteAttempts.push({ key, body });
      if (state.noteAttempts.length === 1) {
        state.notes.push({
          id,
          body: body.body,
          created_by: state.actor,
          created_at: new Date().toISOString(),
        });
        return route.abort('failed');
      }
      return reply({ data: { replayed: true } });
    }
    if (path === `/cases/SUPPORT/${id}`)
      return reply({
        data: {
          id,
          kind: 'SUPPORT',
          title: 'Controlled case',
          status: 'OPEN',
          category: 'general',
          description: 'Controlled support evidence',
          created_at: new Date().toISOString(),
          business_id: business,
          assignedTo: null,
          internalState: 'OPEN',
          notes: state.notes,
        },
      });
    if (path === '/staff') {
      if (req.method() === 'POST') {
        const key = req.headers()['idempotency-key'];
        const body = req.postDataJSON();
        state.staffAttempts.push({ key, body });
        if (key && state.staffKeys.has(key))
          return reply({ data: { replayed: true } });
        if (key) state.staffKeys.add(key);
        return route.abort('failed');
      }
      return reply({
        data: u.searchParams.has('email')
          ? { user_id: 'controlled-rohan', email: '007rohanprasad@gmail.com' }
          : [
              {
                user_id: 'controlled-rohan',
                email: '007rohanprasad@gmail.com',
                staff_role: 'ADMIN',
                is_active: true,
              },
            ],
      });
    }
    if (path === '/assignees') return reply({ data: [] });
    if (path === '/ratings')
      return reply({
        data: [
          {
            id,
            consignment_id: id,
            subject_name: 'Controlled Fleet',
            reviewer_name: 'Controlled Buyer',
            consignment_ref: 'CARGO-A',
            overall: 3,
            comment: 'Controlled review',
            status: state.ratingStatus,
            version: state.ratingVersion,
            created_at: new Date().toISOString(),
          },
        ],
        nextOffset: null,
      });
    if (path === `/ratings/${id}`)
      return reply({
        data: {
          id,
          consignment_id: id,
          consignment_ref: 'CARGO-A',
          overall: 3,
          communication: 3,
          timeliness: 3,
          comment: 'Controlled review',
          status: state.ratingStatus,
          version: state.ratingVersion,
          subject_name: 'Controlled Fleet',
          reviewer_name: 'Controlled Buyer',
          revisions: [
            {
              version: state.ratingVersion,
              status: state.ratingStatus,
              change_reason: 'Controlled revision',
              created_at: new Date().toISOString(),
            },
          ],
        },
      });
    if (path === `/ratings/${id}/moderation`) {
      const body = req.postDataJSON();
      const key = req.headers()['idempotency-key'];
      state.ratingAttempts.push({ key, body });
      if (key && state.ratingKeys.has(key))
        return reply({
          data: {
            id,
            status: state.ratingStatus,
            version: state.ratingVersion,
          },
        });
      if (key) state.ratingKeys.add(key);
      state.decisionCalls.push(body);
      expect(body.expectedVersion).toBe(state.ratingVersion);
      state.ratingVersion++;
      state.ratingStatus = body.status;
      if (state.loseRating) {
        state.loseRating = false;
        return route.abort('failed');
      }
      return reply({
        data: { id, status: state.ratingStatus, version: state.ratingVersion },
      });
    }
    if (path === '/eway')
      return reply({
        data: [
          {
            id,
            consignment_id: id,
            consignment_ref: 'CARGO-A',
            business_name: 'Controlled Seller',
            bill_number: '123456789012',
            status: state.ewayStatus,
            valid_until: '2030-12-15T00:00:00Z',
            created_at: new Date().toISOString(),
            current_decision: true,
          },
        ],
        nextOffset: null,
      });
    if (path === `/eway/${id}`)
      return reply({
        data: {
          id,
          consignment_id: id,
          consignment_ref: 'CARGO-A',
          status: state.ewayStatus,
          bill_number: '123456789012',
          invoice_reference: 'CONTROLLED-INVOICE',
          vehicle_number: 'TEST-TRUCK',
          submitted_by: 'another-controlled-actor',
          valid_until: '2030-12-15T00:00:00Z',
          decision_version: 1,
          current_decision_version: 1,
          applicability: 'REQUIRED',
          signedReadUrl:
            'https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/controlled.png',
          evidence_mime: 'image/png',
          evidence_size: png.length,
          expiresInSeconds: 300,
          events: [],
        },
      });
    if (path === `/eway/${id}/${id}/review`) {
      const body = req.postDataJSON();
      state.decisionCalls.push(body);
      state.ewayStatus = body.decision;
      return reply({
        data: {
          billId: id,
          status: state.ewayStatus,
          officiallyVerified: false,
        },
      });
    }
    if (path === '/operations')
      return reply({
        data: [
          {
            id,
            status: 'FAILED',
            attempts: 2,
            created_at: new Date().toISOString(),
            related_resource_type: 'CONSIGNMENT',
            related_resource_id: id,
            last_error_code: 'PROVIDER_UNAVAILABLE',
          },
        ],
        nextOffset: null,
        checkedAt: new Date().toISOString(),
      });
    if (path === '/records')
      return reply({
        data: [
          {
            id: business,
            public_ref: 'BUSINESS-A',
            label: 'Controlled business',
            status: 'ACTIVE',
          },
        ],
        nextOffset: null,
      });
    if (path.startsWith('/records/'))
      return reply({
        data: {
          record: { id, public_ref: 'CARGO-A', status: 'READY' },
          businesses: [
            {
              id: business,
              public_ref: 'BIZ-A',
              name: 'Controlled business',
              status: 'ACTIVE',
            },
          ],
          orders: [{ id, public_ref: 'ORDER-A', status: 'CONFIRMED' }],
          consignments: [{ id, public_ref: 'CARGO-A', status: 'READY' }],
          trips: [{ id, public_ref: 'TRIP-A', status: 'PLANNED' }],
          cases: [
            { id, kind: 'SUPPORT', title: 'Controlled case', status: 'OPEN' },
          ],
          bank: [
            {
              id,
              payment_reference: 'BANK-RECORD-A',
              purpose: 'GOODS',
              status: 'PAYER_CLAIMED',
              amount_minor: '10000',
            },
          ],
          bounded: true,
          settlementVerified: false,
        },
      });
    return reply({ data: [], nextOffset: null });
  });
  return state;
}
test('failed logout hides private content and blocks reload/focus restoration until explicit sign-in', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/dashboard');
  await expect(page.getByText('Healthy', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Private content is cleared' }),
  ).toContainText('could not be confirmed');
  await expect(page.getByText('Healthy', { exact: true })).toHaveCount(0);
  const reads = state.meReads;
  await page.reload();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByRole('heading', { name: 'Admin session closed locally' }),
  ).toBeVisible();
  expect(state.meReads).toBe(reads);
  state.logoutFails = false;
  await page.getByRole('button', { name: 'Retry sign-out' }).click();
  await expect(page).toHaveURL(/login/);
});
test('a protected 401 immediately removes old status, identity and navigation', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/dashboard');
  await expect(page.getByText('Healthy', { exact: true })).toBeVisible();
  state.expired = true;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page).toHaveURL(/login/);
  await expect(
    page.getByRole('navigation', { name: 'Platform navigation' }),
  ).toHaveCount(0);
  await expect(page.getByText('Healthy', { exact: true })).toHaveCount(0);
});
test('unchanged focus preserves a draft and coalesces slow checks; revoked role fails closed', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto(`/cases/SUPPORT/${id}`);
  const note = page.getByLabel('Internal note');
  await note.fill('Draft stays mounted');
  let finish!: () => void;
  state.hold = new Promise<void>((r) => {
    finish = r;
  });
  const reads = state.meReads;
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => state.meReads).toBe(reads + 1);
  await expect(note).toHaveValue('Draft stays mounted');
  finish();
  state.hold = undefined;
  await expect(note).toHaveValue('Draft stays mounted');
  state.expired = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page).toHaveURL(/login/);
});
test('failed business filter hides old rows and keeps a shareable URL with explicit retry', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/cases');
  await expect(
    page.getByRole('link', { name: 'Business A support' }),
  ).toBeVisible();
  state.failCases = true;
  await page.getByLabel('Business ID').fill(business);
  await expect(page).toHaveURL(new RegExp(`businessId=${business}`));
  await expect(
    page.getByRole('alert').filter({ hasText: 'Case queue unavailable' }),
  ).toContainText('Case queue unavailable');
  await expect(
    page.getByText('New filter failed', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Business A support' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Next', exact: true }),
  ).toBeDisabled();
  state.failCases = false;
  await page.getByRole('button', { name: 'Retry queue' }).click();
  await expect(
    page.getByRole('link', { name: 'Business A support' }),
  ).toBeVisible();
});
test('uncertain case note retries one exact key/body without persisting note text', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto(`/cases/SUPPORT/${id}`);
  await page.getByLabel('Internal note').fill('Private controlled retry note');
  await page.getByLabel('Reason').fill('Controlled retry reason');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(
    page.getByText(/earlier write has an unknown outcome/),
  ).toBeVisible();
  await expect(page.getByLabel('Internal note')).toBeDisabled();
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(
    page.getByText('Internal note added', { exact: true }),
  ).toBeVisible();
  expect(state.notes).toHaveLength(1);
  expect(state.noteAttempts).toHaveLength(2);
  expect(state.noteAttempts[0]).toEqual(state.noteAttempts[1]);
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Private controlled retry note');
});
test('staff can moderate a rating with exact version, reason, confirmation and visible history', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/review-desk/ratings');
  await page.getByRole('link', { name: 'CARGO-A' }).click();
  await page.getByLabel('Reason').fill('Controlled abusive content policy');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Decision recorded' }),
  ).toContainText('Decision recorded');
  expect(state.decisionCalls).toEqual([
    {
      status: 'HIDDEN',
      reason: 'Controlled abusive content policy',
      expectedVersion: 1,
    },
  ]);
  await expect(
    page.getByRole('definition').filter({ hasText: /^HIDDEN$/ }),
  ).toBeVisible();
});
test('manual e-way review requires private preview and independent exact confirmation', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto(`/review-desk/eway/${id}`);
  await expect(
    page.getByRole('img', { name: 'Submitted document evidence' }),
  ).toBeVisible();
  await page
    .getByLabel('Reason')
    .fill('Inspected controlled synthetic evidence only');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Decision recorded' }),
  ).toContainText('Decision recorded');
  expect(state.decisionCalls).toEqual([
    {
      decision: 'MANUALLY_REVIEWED',
      note: 'Inspected controlled synthetic evidence only',
    },
  ]);
});
test('linked record workspace and operations retain human references without implying bank settlement', async ({
  page,
}) => {
  await fixture(page);
  await page.goto('/operations');
  await expect(
    page.getByText('PROVIDER_UNAVAILABLE', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Open affected record' }).click();
  await expect(page.getByRole('heading', { name: 'CARGO-A' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'ORDER-A' })).toBeVisible();
  await expect(page.getByText(/BANK-RECORD-A/)).toBeVisible();
  await expect(
    page.getByText(/not independently verified settlement/),
  ).toBeVisible();
});
test('Review Desk navigation is responsive and keyboard-accessible', async ({
  page,
}) => {
  await fixture(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/review-desk');
  await expect(
    page.getByRole('heading', { name: 'Review Desk' }),
  ).toBeVisible();
  const width = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    screen: innerWidth,
  }));
  expect(width.document).toBeLessThanOrEqual(width.screen);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
});

test('unknown rating moderation replays the original version after reload, without storing its reason', async ({
  page,
}) => {
  const state = await fixture(page);
  state.loseRating = true;
  await page.goto(`/review-desk/ratings/${id}`);
  await page.getByLabel('Reason').fill('Controlled exact moderation retry');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(page.getByText(/Outcome unknown/)).toBeVisible();
  await page.reload();
  await page.getByLabel('Reason').fill('Controlled exact moderation retry');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Retry exact decision' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Decision recorded' }),
  ).toContainText('Decision recorded');
  expect(state.ratingAttempts).toHaveLength(2);
  expect(state.ratingAttempts[0]).toEqual(state.ratingAttempts[1]);
  expect(state.decisionCalls).toHaveLength(1);
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Controlled exact moderation retry');
});

test('Admin OTP target survives reload and explicit resend requires a new send, without storing the code', async ({
  page,
}) => {
  await fixture(page);
  let sends = 0;
  await page.route('https://challenges.cloudflare.com/turnstile/**', (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: "window.turnstile={render:(_target,options)=>options.callback('controlled-token'),reset:()=>{}};",
    }),
  );
  await page.route('**/api/auth/email-otp/send-verification-otp', (r) => {
    sends++;
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true }),
    });
  });
  await page.goto('/login');
  await page
    .getByLabel('Email', { exact: true })
    .fill('007rohanprasad@gmail.com');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page.getByLabel('Verification code')).toBeVisible();
  await page.getByLabel('Verification code').fill('654321');
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('654321');
  await page.reload();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(
    '007rohanprasad@gmail.com',
  );
  await expect(page.getByLabel('Verification code')).toHaveValue('');
  await page.getByRole('button', { name: 'Resend code', exact: true }).click();
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page.getByLabel('Verification code')).toBeVisible();
  expect(sends).toBe(2);
});

test('uncertain staff access changes retain one exact key and locked confirmation', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/staff');
  await page.getByLabel('Exact account email').fill('007rohanprasad@gmail.com');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByLabel('Access active').uncheck();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Controlled access pause reason');
  await page.getByRole('checkbox', { name: /I confirm revoking/ }).check();
  await page.getByRole('button', { name: 'Save staff access' }).click();
  await expect(
    page.getByText(/access change has an unknown outcome/),
  ).toBeVisible();
  await expect(page.getByLabel('Reason', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Retry exact access change' }).click();
  await expect(
    page.getByText('Staff access revoked', { exact: true }),
  ).toBeVisible();
  expect(state.staffAttempts).toHaveLength(2);
  expect(state.staffAttempts[0]).toEqual(state.staffAttempts[1]);
  expect(state.staffKeys.size).toBe(1);
});

import { test, expect, type Page } from '@playwright/test';

async function staffApi(
  page: Page,
  role: 'SUPER_ADMIN' | 'ADMIN' = 'SUPER_ADMIN',
) {
  await page.route('**/api/v1/platform/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/v1/platform', '');
    let data: unknown;
    if (path === '/me')
      data = { userId: 'staff-1', email: 'staff@example.test', role };
    else if (path === '/assignees')
      data = [{ user_id: 'staff-1', display_name: 'Test operator' }];
    else if (path === '/overview')
      data = {
        checkedAt: new Date().toISOString(),
        worker: { lastCompletedAt: new Date().toISOString(), stale: false },
        jobs: { pending: 2, failed: 1 },
        outbox: { pending: 3, dead_lettered: 0 },
        cases: { support_open: 1, dispute_open: 2, incident_open: 0 },
      };
    else if (path === '/cases')
      data = [
        {
          kind: 'SUPPORT',
          id: '11111111-1111-4111-8111-111111111111',
          title: 'Route help',
          status: 'OPEN',
          created_at: new Date().toISOString(),
          business_ref: 'FLEET-1',
          business_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          assigned_to: null,
        },
      ];
    else if (path.startsWith('/cases/SUPPORT/'))
      data = {
        kind: 'SUPPORT',
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Route help',
        status: 'OPEN',
        category: 'general',
        description: 'Need help with route.',
        created_at: new Date().toISOString(),
        business_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        assignedTo: null,
        notes: [],
      };
    else if (path === '/records')
      data = [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          public_ref: 'FLEET-1',
          label: 'Test fleet',
          status: 'ACTIVE',
        },
      ];
    else if (path === '/lookup')
      data = {
        type: 'business',
        record: {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          public_ref: 'FLEET-1',
          name: 'Test fleet',
          kind: 'FLEET_OWNER',
          status: 'ACTIVE',
        },
        timeline: [],
      };
    else if (path === '/audit') data = [];
    else if (path === '/staff') data = [];
    else data = { replayed: false };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        path === '/cases' || path === '/audit' || path === '/records'
          ? { data, nextOffset: null }
          : { data },
      ),
    });
  });
}

test('owner can navigate overview, cases, lookup and audit', async ({
  page,
}) => {
  await staffApi(page);
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Platform overview' }),
  ).toBeVisible();
  await expect(page.getByText('Healthy')).toBeVisible();
  await page.getByRole('link', { name: 'Cases', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Route help' })).toBeVisible();
  await page.getByRole('link', { name: 'Route help' }).click();
  await expect(page.getByText('Need help with route.')).toBeVisible();
  await page.getByRole('link', { name: 'Records', exact: true }).click();
  await page.getByLabel('Reference or business name').fill('FLEET-1');
  await expect(page.getByText('Test fleet')).toBeVisible();
  await page.getByRole('link', { name: 'Audit', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Staff audit' }),
  ).toBeVisible();
});

test('operator navigation hides owner controls on a mobile viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await staffApi(page, 'ADMIN');
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Platform overview' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Staff', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Audit', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: 'Cases', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Case queue' })).toBeVisible();
});

test('staff can add a case note and assign an active teammate', async ({
  page,
}) => {
  await staffApi(page, 'ADMIN');
  const changes: Array<{
    body: Record<string, unknown>;
    idempotencyKey: string | undefined;
  }> = [];
  await page.route(
    '**/api/v1/platform/cases/SUPPORT/*/triage',
    async (route) => {
      changes.push({
        body: route.request().postDataJSON(),
        idempotencyKey: route.request().headers()['idempotency-key'],
      });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { replayed: false } }),
      });
    },
  );
  await page.goto('/cases/SUPPORT/11111111-1111-4111-8111-111111111111');
  await expect(page.getByText('Need help with route.')).toBeVisible();
  await page.getByLabel('Internal note').fill('Called the driver for details.');
  await page.getByLabel('Reason for this change').fill('Driver requested help');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByText('Internal note added')).toBeVisible();
  await page.getByLabel('Assign to active staff').selectOption('staff-1');
  await page
    .getByLabel('Reason for this change')
    .fill('Operator will follow up');
  await page.getByRole('button', { name: 'Save assignment' }).click();
  await expect(page.getByText('Assignment saved')).toBeVisible();
  expect(changes).toHaveLength(2);
  expect(changes[0].body).toMatchObject({
    action: 'NOTE',
    body: 'Called the driver for details.',
    reason: 'Driver requested help',
  });
  expect(changes[1].body).toMatchObject({
    action: 'ASSIGN',
    assignedTo: 'staff-1',
    reason: 'Operator will follow up',
  });
  expect(changes.every((change) => Boolean(change.idempotencyKey))).toBe(true);
  expect(changes[0].idempotencyKey).not.toBe(changes[1].idempotencyKey);
});

test('admin cannot open super-admin pages by direct URL', async ({ page }) => {
  await staffApi(page, 'ADMIN');
  await page.goto('/staff');
  await expect(
    page.getByRole('heading', { name: 'Super admin access required' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Staff access' })).toHaveCount(
    0,
  );
  await page.goto('/audit');
  await expect(
    page.getByRole('heading', { name: 'Super admin access required' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Staff audit' })).toHaveCount(
    0,
  );
});

test('super admin can inspect and pause a verified admin account', async ({
  page,
}) => {
  await staffApi(page);
  const changes: Record<string, unknown>[] = [];
  await page.route('**/api/v1/platform/staff*', async (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'POST') {
      changes.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { replayed: false } }),
      });
      return;
    }
    const data = url.searchParams.has('email')
      ? { user_id: 'rohan-1', email: '007rohanprasad@gmail.com' }
      : [
          {
            user_id: 'rohan-1',
            email: '007rohanprasad@gmail.com',
            staff_role: 'ADMIN',
            is_active: true,
          },
        ];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data }),
    });
  });
  await page.goto('/staff');
  await expect(page.getByText('Current staff')).toBeVisible();
  await page.getByLabel('Exact account email').fill('007rohanprasad@gmail.com');
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByText('Fixed role: Admin')).toBeVisible();
  await page.getByLabel('Access active').uncheck();
  await page.getByLabel('Reason').fill('Temporary access pause');
  await page.getByRole('checkbox', { name: /I confirm revoking/ }).check();
  await page.getByRole('button', { name: 'Save staff access' }).click();
  await expect(page.getByText('Staff access revoked')).toBeVisible();
  expect(changes).toEqual([
    {
      userId: 'rohan-1',
      role: 'ADMIN',
      active: false,
      reason: 'Temporary access pause',
    },
  ]);
});

test('email code sign-in requires a confirmed session', async ({ page }) => {
  await page.route('**/api/auth/email-otp/send-verification-otp', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
  );
  await page.route('**/api/auth/sign-in/email-otp', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ user: { id: 'staff-1' } }),
    }),
  );
  await staffApi(page);
  await page.goto('/login');
  await page.getByLabel('Email').fill('lakshaygoyal5280@gmail.com');
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('non-roster email cannot request an admin sign-in code', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('outsider@example.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(
    page.getByText(
      `This email is not approved for ${process.env.NEXT_PUBLIC_APP_NAME || 'VT'} Operations`,
    ),
  ).toBeVisible();
  await expect(page.getByLabel('Verification code')).toHaveCount(0);
});

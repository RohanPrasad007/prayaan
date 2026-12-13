import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const id = '11111111-1111-4111-8111-111111111111';
const audit = '22222222-2222-4222-8222-222222222222';
const json = (value: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(value),
});
const detail = (canApprove = true) => ({
  kind: 'VEHICLE',
  id,
  label: 'GJ01VT1234',
  publicRef: 'VEH-TEST',
  businessName: 'Controlled Fleet',
  status: 'PENDING',
  revision: 4,
  officialVerification: false,
  canApprove,
  blockers: canApprove
    ? []
    : ['REGISTRATION_CERTIFICATE: current independent manual review required'],
  documents: [
    {
      id,
      documentType: 'REGISTRATION_CERTIFICATE',
      uploaded: true,
      current: canApprove,
      independent: true,
      reviewDecision: canApprove ? 'MANUALLY_REVIEWED' : null,
      reviewExpiresOn: null,
    },
  ],
});
async function staff(page: Page) {
  await page.route('**/api/v1/platform/me', (route) =>
    route.fulfill(
      json({
        data: {
          userId: 'reviewer',
          email: 'staff@example.test',
          role: 'ADMIN',
        },
      }),
    ),
  );
}
async function fill(page: Page, decision = 'APPROVE') {
  await page.getByLabel('Decision', { exact: true }).selectOption(decision);
  await page
    .getByLabel('Decision reason')
    .fill('Independent required document checks completed');
  await page.getByRole('checkbox').check();
}

test('queue uses fresh scope, pagination, and review links without showing stale results on failure', async ({
  page,
}) => {
  await staff(page);
  let fail = false;
  await page.route('**/api/v1/platform/verifications?*', (route) => {
    if (fail)
      return route.fulfill(
        json({ error: { message: 'Queue unavailable' } }, 503),
      );
    const query = new URL(route.request().url()).searchParams;
    return route.fulfill(
      json({
        data:
          query.get('offset') === '25' || query.get('kind') === 'DRIVER'
            ? []
            : [
                {
                  kind: 'VEHICLE',
                  id,
                  label: 'GJ01VT1234',
                  public_ref: 'VEH-TEST',
                  business_name: 'Controlled Fleet',
                  status: 'PENDING',
                },
              ],
        nextOffset: query.get('offset') === '0' ? 25 : null,
      }),
    );
  });
  await page.goto('/verifications');
  await expect(
    page.getByRole('link', { name: 'Open vehicle review' }),
  ).toHaveAttribute(
    'href',
    `/verifications/VEHICLE/${id}?returnTo=%2Fverifications`,
  );
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(
    page.getByRole('link', { name: 'Open vehicle review' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(
    page.getByRole('link', { name: 'Open vehicle review' }),
  ).toBeVisible();
  fail = true;
  await page.getByRole('button', { name: 'Refresh queue' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Queue unavailable' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Open vehicle review' }),
  ).toHaveCount(0);
});
test('missing current reviews block approval but permit a reasoned independent rejection', async ({
  page,
}) => {
  await staff(page);
  let posted: unknown;
  await page.route(
    `**/api/v1/platform/verifications/VEHICLE/${id}`,
    (route) => {
      if (route.request().method() === 'GET')
        return route.fulfill(json({ data: detail(false) }));
      posted = route.request().postDataJSON();
      return route.fulfill(
        json({
          data: {
            kind: 'VEHICLE',
            id,
            status: 'REJECTED',
            revision: 5,
            auditId: audit,
            officialVerification: false,
          },
        }),
      );
    },
  );
  await page.goto(`/verifications/VEHICLE/${id}`);
  await fill(page);
  await expect(
    page.getByRole('button', { name: 'Approve vehicle' }),
  ).toBeDisabled();
  await expect(
    page.getByRole('link', { name: 'Review this document' }),
  ).toHaveAttribute('href', `#document-${id}`);
  await fill(page, 'REJECT');
  await page.getByRole('button', { name: 'Reject vehicle' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Final decision recorded' }),
  ).toBeVisible();
  expect(posted).toEqual({
    decision: 'REJECT',
    reason: 'Independent required document checks completed',
    expectedRevision: 4,
  });
});
test('uncertain approval retries the exact key and body and does not persist private reasons', async ({
  page,
}) => {
  await staff(page);
  const bodies: string[] = [],
    keys: string[] = [];
  await page.route(
    `**/api/v1/platform/verifications/VEHICLE/${id}`,
    (route) => {
      if (route.request().method() === 'GET')
        return route.fulfill(json({ data: detail() }));
      bodies.push(route.request().postData()!);
      keys.push(route.request().headers()['idempotency-key']!);
      return route.fulfill(
        bodies.length === 1
          ? json({ error: { message: 'Connection interrupted' } }, 503)
          : json({
              data: {
                kind: 'VEHICLE',
                id,
                status: 'VERIFIED',
                revision: 5,
                auditId: audit,
                officialVerification: false,
              },
            }),
      );
    },
  );
  await page.goto(`/verifications/VEHICLE/${id}`);
  await fill(page);
  await page.getByRole('button', { name: 'Approve vehicle' }).click();
  await expect(
    page.getByRole('button', { name: 'Retry exact decision' }),
  ).toBeVisible();
  await expect(page.getByLabel('Decision reason')).toBeDisabled();
  const stored = await page.evaluate(() =>
    JSON.stringify(Object.entries(sessionStorage)),
  );
  expect(stored).not.toContain('Independent required');
  await page.getByRole('button', { name: 'Retry exact decision' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Final decision recorded' }),
  ).toBeVisible();
  expect(keys[0]).toBe(keys[1]);
  expect(bodies[0]).toBe(bodies[1]);
});
test('stale revision reloads current evidence, never shows an approval receipt', async ({
  page,
}) => {
  await staff(page);
  let changed = false;
  await page.route(
    `**/api/v1/platform/verifications/VEHICLE/${id}`,
    (route) => {
      if (route.request().method() === 'GET')
        return route.fulfill(
          json({
            data: changed ? { ...detail(false), revision: 5 } : detail(),
          }),
        );
      changed = true;
      return route.fulfill(
        json(
          {
            error: {
              code: 'VERIFICATION_CHANGED',
              message: 'Subject changed. Reload before deciding.',
            },
          },
          409,
        ),
      );
    },
  );
  await page.goto(`/verifications/VEHICLE/${id}`);
  await fill(page);
  await page.getByRole('button', { name: 'Approve vehicle' }).click();
  await page.getByText('Decision record', { exact: true }).click();
  await expect(page.getByText(/Revision 5/)).toBeVisible();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await expect(
    page.getByRole('button', { name: 'Approve vehicle' }),
  ).toBeDisabled();
  await expect(page.getByText(/Audit 2222/)).toHaveCount(0);
});
test('verification form has no serious accessibility violations', async ({
  page,
}) => {
  await staff(page);
  await page.route(`**/api/v1/platform/verifications/VEHICLE/${id}`, (route) =>
    route.fulfill(json({ data: detail() })),
  );
  await page.goto(`/verifications/VEHICLE/${id}`);
  await expect(page.getByRole('heading', { name: 'GJ01VT1234' })).toBeVisible();
  const result = await new AxeBuilder({ page }).analyze();
  expect(
    result.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact || ''),
    ),
  ).toEqual([]);
});

test('changing reason or reloading current evidence clears decision confirmation', async ({
  page,
}) => {
  await staff(page);
  await page.route(`**/api/v1/platform/verifications/VEHICLE/${id}`, (route) =>
    route.fulfill(json({ data: detail() })),
  );
  await page.goto(`/verifications/VEHICLE/${id}`);
  await fill(page);
  await page
    .getByLabel('Decision reason')
    .fill('A changed independent decision reason');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Reload current status' }).click();
  await page.getByText('Decision record', { exact: true }).click();
  await expect(page.getByText(/Revision 4/)).toBeVisible();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
});

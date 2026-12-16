import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';

const id = '11111111-1111-4111-8111-111111111111';
const directory = 'docs/testing/ux/admin-eway-review';
const signed =
  'https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/test/eway.png';
async function fixture(page: Page) {
  const state = {
    writes: 0,
    record: {
      id,
      consignment_id: id,
      consignment_ref: 'CONTROLLED-CARGO',
      status: 'PARTY_SUPPLIED',
      bill_number: '123456789012',
      invoice_reference: 'CONTROLLED-INVOICE',
      vehicle_number: 'TEST-TRUCK',
      submitted_by: 'another-admin',
      valid_until: '2030-12-15T00:00:00Z',
      decision_version: 2,
      current_decision_version: 2,
      applicability: 'REQUIRED',
      signedReadUrl: signed,
      evidence_mime: 'image/png',
      evidence_size: 68,
      expiresInSeconds: 300,
      events: [
        {
          kind: 'REJECTED',
          details: { note: 'Controlled historical reason' },
          created_at: '2026-12-10T12:00:00Z',
        },
      ],
    },
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() !== 'GET') {
      state.writes++;
      return route.fulfill({ json: { data: {} } });
    }
    if (path.endsWith('/me'))
      return route.fulfill({
        json: {
          data: {
            userId: 'staff-1',
            email: 'staff@example.test',
            role: 'ADMIN',
          },
        },
      });
    if (path.endsWith(`/eway/${id}`))
      return route.fulfill({ json: { data: state.record } });
    if (path.endsWith('/eway'))
      return route.fulfill({
        json: {
          data: [
            {
              id,
              consignment_ref: 'CONTROLLED-CARGO',
              business_name: 'Controlled Seller',
              bill_number: '123456789012',
              status: state.record.status,
              valid_until: state.record.valid_until,
              current_decision: true,
            },
          ],
          nextOffset: null,
        },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.route(signed, (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  );
  return state;
}

test('eway structured queue, private evidence and readable history remain accessible across viewports', async ({
  page,
}) => {
  const state = await fixture(page);
  await mkdir(directory, { recursive: true });
  for (const [view, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
    ['small-mobile', 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/review-desk/eway');
    await expect(
      page.getByRole('link', { name: 'CONTROLLED-CARGO', exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `${directory}/after-queue-${view}.png`,
      fullPage: true,
    });
    await page
      .getByRole('link', { name: 'CONTROLLED-CARGO', exact: true })
      .click();
    await expect(
      page.getByAltText('Submitted document evidence'),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Private evidence', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Bill 2 · Current 2', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Controlled historical reason', { exact: true }),
    ).toBeHidden();
    await page.getByText('History', { exact: true }).click();
    await expect(
      page.getByText('Controlled historical reason', { exact: true }),
    ).toBeVisible();
    await page.getByText('History', { exact: true }).click();
    await page
      .getByLabel('Reason', { exact: true })
      .fill('Controlled review draft');
    await expect(
      page.getByRole('button', { name: 'Confirm decision' }),
    ).toBeDisabled();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const findings = await new AxeBuilder({ page })
      .include('#admin-main')
      .analyze();
    expect(
      findings.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `${directory}/after-detail-${view}.png`,
      fullPage: true,
    });
  }
  expect(state.writes).toBe(0);
});

for (const scenario of [
  'own',
  'notRequired',
  'replaced',
  'expired',
  'missingPreview',
] as const)
  test(`eway explains ${scenario} blocker without a decision write`, async ({
    page,
  }) => {
    const state = await fixture(page);
    if (scenario === 'own') state.record.submitted_by = 'staff-1';
    if (scenario === 'notRequired')
      state.record.applicability = 'NOT_APPLICABLE';
    if (scenario === 'replaced') state.record.current_decision_version = 3;
    if (scenario === 'expired')
      state.record.valid_until = '2020-01-01T00:00:00Z';
    if (scenario === 'missingPreview') state.record.signedReadUrl = '';
    await page.goto(`/review-desk/eway/${id}`);
    const message = {
      own: 'You submitted this evidence.',
      notRequired: 'The current applicability does not require',
      replaced: 'The applicability decision changed.',
      expired: 'The bill validity has expired',
      missingPreview: 'Load and inspect the current private preview',
    }[scenario];
    await expect(
      page.getByRole('alert').filter({ hasText: message }),
    ).toBeVisible();
    await page
      .getByLabel('Reason', { exact: true })
      .fill('Controlled independent evidence review');
    await page.getByRole('checkbox').check();
    await expect(
      page.getByRole('button', { name: 'Confirm decision' }),
    ).toBeDisabled();
    if (scenario === 'expired') {
      await page
        .getByLabel('Decision', { exact: true })
        .selectOption('REJECTED');
      await page.getByRole('checkbox').check();
      await expect(
        page.getByRole('button', { name: 'Confirm decision' }),
      ).toBeEnabled();
    }
    expect(state.writes).toBe(0);
  });

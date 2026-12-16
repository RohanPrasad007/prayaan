import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';

const directory = 'docs/testing/ux/admin-document-queue';
const subject = '11111111-1111-4111-8111-111111111111';
const documentId = '22222222-2222-4222-8222-222222222222';
const driverDocument = '33333333-3333-4333-8333-333333333333';
const rows = [
  {
    kind: 'VEHICLE_DOCUMENT',
    id: documentId,
    subject_id: subject,
    subject_label: 'GJ01 AB1234',
    subject_ref: 'VEH-1234',
    owner_business_id: subject,
    business_name: 'Controlled transport business',
    document_type: 'REGISTRATION_CERTIFICATE',
    uploaded_at: '2026-12-10T12:00:00Z',
    latest_decision: 'REJECTED',
    reviewed_at: '2026-12-11T12:00:00Z',
    review_expires_on: null,
  },
  {
    kind: 'DRIVER_ASSET',
    id: driverDocument,
    subject_id: subject,
    subject_label: 'Controlled Driver',
    subject_ref: 'DRV-4321',
    owner_business_id: null,
    document_type: 'DRIVING_LICENSE',
    uploaded_at: '2026-12-09T12:00:00Z',
    latest_decision: 'MANUALLY_REVIEWED',
    reviewed_at: '2026-12-10T12:00:00Z',
    review_expires_on: '2026-12-11',
  },
];

test('invalid legacy document references preserve only sanitized local queue return context without fetching evidence', async ({
  page,
}) => {
  await page.route('**/api/v1/platform/me', (route) =>
    route.fulfill({
      json: {
        data: { userId: 'staff-1', email: 'staff@example.test', role: 'ADMIN' },
      },
    }),
  );
  let evidenceReads = 0;
  await page.route('**/api/v1/platform/document-reviews/**', (route) => {
    evidenceReads++;
    return route.fulfill({ status: 500, json: {} });
  });
  const back =
    '/document-reviews?kind=VEHICLE_DOCUMENT&status=REJECTED&offset=25';
  await page.goto(
    `/document-reviews/INVALID/not-an-id?returnTo=${encodeURIComponent(back + '&unexpected=drop')}`,
  );
  await expect(
    page.getByRole('heading', { name: 'Invalid document reference' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Return to Document Review' }),
  ).toHaveAttribute('href', back);
  await page.goto(
    '/document-reviews/INVALID/not-an-id?returnTo=https%3A%2F%2Fexample.test',
  );
  await expect(
    page.getByRole('link', { name: 'Return to Document Review' }),
  ).toHaveAttribute('href', '/document-reviews');
  expect(evidenceReads).toBe(0);
});

test('document queue layout and exact workspace links', async ({ page }) => {
  await page.route('**/api/v1/platform/me', (route) =>
    route.fulfill({
      json: {
        data: { userId: 'staff-1', email: 'staff@example.test', role: 'ADMIN' },
      },
    }),
  );
  await page.route('**/api/v1/platform/document-review-queue?*', (route) =>
    route.fulfill({ json: { data: rows, nextOffset: null } }),
  );
  await mkdir(directory, { recursive: true });
  for (const [name, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
    ['small-mobile', 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/document-reviews?status=ALL&offset=25');
    await expect(
      page.getByRole('link', { name: /Registration certificate/ }),
    ).toBeVisible();
    const rc = page.getByRole('link', { name: /Registration certificate/ });
    const target = new URL(
      (await rc.getAttribute('href')) ?? '',
      'http://localhost',
    );
    expect(target.pathname).toBe(`/verifications/VEHICLE/${subject}`);
    expect(target.searchParams.get('document')).toBe(documentId);
    expect(target.searchParams.get('returnTo')).toBe(
      '/document-reviews?status=ALL&offset=25',
    );
    const licence = page.getByRole('link', { name: /Driving licence/ });
    const driverTarget = new URL(
      (await licence.getAttribute('href')) ?? '',
      'http://localhost',
    );
    expect(driverTarget.pathname).toBe(`/verifications/DRIVER/${subject}`);
    expect(driverTarget.searchParams.get('document')).toBe(driverDocument);
    // The queue presents recorded decisions, never an inferred final approval.
    await expect(
      page.getByText('Latest document decision', { exact: true }),
    ).toHaveCount(2);
    await expect(
      page.getByText('Review expiry (India)', { exact: true }),
    ).toHaveCount(2);
    await expect(
      page.getByText('Controlled transport business', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('2026-12-11', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Save manual decision|Approve/ }),
    ).toHaveCount(0);
    await rc.focus();
    await expect(rc).toBeFocused();
    if (width <= 390) {
      // The decision column must not squeeze the document identity into a sliver.
      const bounds = await rc.boundingBox();
      expect(bounds?.width).toBeGreaterThan(width * 0.6);
    }
    // Wait for the loading-disabled control's opacity transition before axe.
    await expect(page.getByRole('button', { name: 'Previous page' })).toHaveCSS(
      'opacity',
      '1',
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const accessibility = await new AxeBuilder({ page })
      .include('#admin-main')
      .analyze();
    expect(
      accessibility.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
    await page.screenshot({
      path: `${directory}/after-${name}.png`,
      fullPage: true,
    });
  }
});

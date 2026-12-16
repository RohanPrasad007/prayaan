import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const vendorURL = 'http://127.0.0.1:3200';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/vendor/get-session**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: 'null',
      headers: {
        'access-control-allow-origin': vendorURL,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type,x-vt-app,x-vt-language',
        'access-control-allow-methods': 'GET,OPTIONS',
      },
    }),
  );
});

for (const path of [
  '/orders',
  '/orders/00000000-0000-4000-8000-000000000000',
  '/dashboard',
  '/cart',
  '/checkout',
  '/negotiations',
  '/rfqs',
  '/rfqs/00000000-0000-4000-8000-000000000000',
  '/issues',
  '/notifications',
  '/profile',
  '/subscription',
  '/listings',
]) {
  test(`vendor ${path} requires a connected session`, async ({ page }) => {
    await page.goto(`${vendorURL}${path}`);
    await expect(page).toHaveURL(/\/login\?redirect=/);
    expect(new URL(page.url()).searchParams.get('redirect')).toBe(path);
    await expect(
      page.getByRole('textbox', { name: 'Email address', exact: true }),
    ).toBeVisible();
  });
}

for (const path of ['/catalogue', '/support']) {
  test(`vendor ${path} remains available without a session`, async ({
    page,
  }) => {
    await page.goto(`${vendorURL}${path}`);
    await expect(page).toHaveURL(`${vendorURL}${path}`);
  });
}

test('vendor sign-in has no automatically detected WCAG A or AA violations', async ({
  page,
}) => {
  await page.goto(`${vendorURL}/login`);
  await expect(
    page.getByRole('textbox', { name: 'Email address', exact: true }),
  ).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});

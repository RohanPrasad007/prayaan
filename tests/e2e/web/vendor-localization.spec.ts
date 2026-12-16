import { expect, test } from '@playwright/test';
import { createTextI18n } from '@vt/i18n';
import {
  workflowResources,
  workflowSourceKeys,
} from '../../../apps/vendor-web/src/i18n/workflows';

for (const language of ['en', 'hi', 'kn'] as const) {
  test(`Vendor ${language}: regional catalogue preserves source records, search draft and request scope at 320px`, async ({
    page,
  }) => {
    const engine = createTextI18n(language, workflowResources);
    const text = (source: string) =>
      engine.getFixedT(
        language,
        'vtVendorWorkflows',
      )(workflowSourceKeys[source]);
    const original = 'Original ಅಂಗಡಿ रमेश <Gate> 001234';
    const reads: string[] = [];
    const writes: string[] = [];
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3200',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,x-vt-app,x-vt-language',
      'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS',
    };
    await page.setViewportSize({ width: 320, height: 800 });
    await page.addInitScript(
      (locale) => localStorage.setItem('vt_language', locale),
      language,
    );
    await page.route('**/api/**', async (route) => {
      const request = route.request(),
        path = new URL(request.url()).pathname;
      if (request.method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers });
      if (request.method() !== 'GET') writes.push(path);
      const reply = (data: unknown) =>
        route.fulfill({
          status: 200,
          headers,
          contentType: 'application/json',
          body: JSON.stringify(data),
        });
      if (path.endsWith('/get-session')) return reply(null);
      if (path.endsWith('/lots')) {
        reads.push(request.url());
        return reply({
          data: [
            {
              id: '550e8400-e29b-41d4-a716-446655440011',
              seller_business_id: '550e8400-e29b-41d4-a716-446655440012',
              seller_name: original,
              title: original,
              unit_code: 'KG',
              asking_price_minor: 12500,
              available_qty: '100',
              minimum_order_qty: '10',
              status: 'PUBLISHED',
              origin_location: null,
              description: '',
              created_at: '2026-12-01T00:00:00Z',
            },
          ],
        });
      }
      return reply({ data: [] });
    });
    await page.goto('http://127.0.0.1:3200/catalogue');
    await expect(page.locator('html')).toHaveAttribute(
      'lang',
      `${language}-IN`,
    );
    await expect(
      page.getByRole('heading', { name: original, exact: true }),
    ).toBeVisible();
    const search = page.locator('input[type=search]').first();
    await search.fill('Original');
    await expect(search).toHaveValue('Original');
    await expect.poll(() => reads.length).toBeGreaterThan(0);
    await page.waitForTimeout(600); // Let the existing search debounce settle before measuring locale-only effects.
    const count = reads.length;
    const selector = page.getByTestId('vt-language-selector').first();
    const next = language === 'kn' ? 'hi' : 'kn';
    await selector.selectOption(next);
    await expect(page.locator('html')).toHaveAttribute('lang', `${next}-IN`);
    await expect(search).toHaveValue('Original');
    await expect(
      page.getByRole('heading', { name: original, exact: true }),
    ).toBeVisible();
    await page.waitForTimeout(400);
    expect(reads).toHaveLength(count);
    expect(writes).toEqual([]);
    await selector.selectOption(language);
    await expect(search).toHaveAttribute('aria-label', text('Search products'));
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute(
      'lang',
      `${language}-IN`,
    );
  });
}

test('Vendor exposes one public selector before sign-in and preserves a held OTP submission across all languages', async ({
  page,
}) => {
  const sends: { body: unknown; language?: string }[] = [];
  let sessions = 0,
    release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const headers = {
    'access-control-allow-origin': 'http://127.0.0.1:3200',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type,x-vt-app,x-vt-language',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    if (path.endsWith('/get-session')) {
      sessions++;
      return route.fulfill({ json: null, headers });
    }
    if (path.endsWith('/send-verification-otp')) {
      sends.push({
        body: request.postDataJSON(),
        language: request.headers()['x-vt-language'],
      });
      await held;
      return route.fulfill({ json: { success: true }, headers });
    }
    return route.fulfill({ json: { data: [] }, headers });
  });
  await page.goto('http://127.0.0.1:3200/login');
  const selector = page.getByTestId('vt-language-selector');
  await expect(selector).toHaveCount(1);
  const email = page.locator('input[type=email]');
  await email.fill('Original_Owner@example.test');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  try {
    await expect.poll(() => sends.length).toBe(1);
    const count = sessions;
    for (const language of ['hi', 'kn', 'en'] as const) {
      await selector.selectOption(language);
      await expect(page.locator('html')).toHaveAttribute(
        'lang',
        `${language}-IN`,
      );
      await expect(email).toHaveValue('Original_Owner@example.test');
      await expect(email).toBeDisabled();
      expect(sends).toHaveLength(1);
      expect(sessions).toBe(count);
    }
    expect(sends[0].language).toBe('en');
  } finally {
    release();
  }
  await expect(
    page.getByRole('heading', { name: 'Check your email', exact: true }),
  ).toBeVisible();
  expect(sends).toHaveLength(1);
});

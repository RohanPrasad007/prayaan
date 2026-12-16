import { expect, test } from '@playwright/test';

for (const app of [
  {
    scope: 'vendor',
    port: 3200,
    placeholder: 'Enter your email address',
    retry: 'Retry Vendor context',
  },
  {
    scope: 'fleet',
    port: 3100,
    placeholder: 'name@example.com',
    retry: 'Retry Fleet identity',
  },
]) {
  test(`${app.scope}: seven isolated browser contexts coalesce focus bursts and honor session retry timing`, async ({
    browser,
  }) => {
    const contexts = [];
    try {
      for (let i = 0; i < 7; i++) {
        const context = await browser.newContext();
        contexts.push(context);
        const page = await context.newPage();
        await page.clock.install();
        const origin = `http://127.0.0.1:${app.port}`;
        let reads = 0,
          limited = false;
        await page.route(
          `**/api/auth/${app.scope}/get-session**`,
          async (route) => {
            const headers = {
              'access-control-allow-origin': origin,
              'access-control-allow-credentials': 'true',
              'access-control-allow-headers':
                'content-type,x-vt-app,x-vt-language',
              'access-control-allow-methods': 'GET,OPTIONS',
              'access-control-expose-headers': 'Retry-After,X-Retry-After',
            };
            if (route.request().method() === 'OPTIONS')
              return route.fulfill({ status: 204, headers });
            reads++;
            return route.fulfill({
              status: limited ? 429 : 200,
              headers: {
                ...headers,
                ...(limited ? { 'Retry-After': '1' } : {}),
              },
              contentType: 'application/json',
              body: limited
                ? JSON.stringify({ message: 'controlled throttle' })
                : 'null',
            });
          },
        );
        await page.goto(`${origin}/login`);
        const email = page.getByPlaceholder(app.placeholder);
        await expect(email).toBeVisible();
        await email.fill(`actor-${i}@example.test`);
        await page.clock.fastForward(5000);
        const initial = reads;
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await expect.poll(() => reads).toBe(initial + 1);
        // Each request completes between events: in-flight dedupe alone cannot pass this.
        for (let burst = 0; burst < 3; burst++) {
          await page.evaluate(() => {
            window.dispatchEvent(new Event('focus'));
            document.dispatchEvent(new Event('visibilitychange'));
          });
          await expect(email).toHaveValue(`actor-${i}@example.test`);
        }
        expect(reads).toBe(initial + 1);
        if (i === 0) {
          limited = true;
          await page.clock.fastForward(5000);
          await page.evaluate(() => window.dispatchEvent(new Event('focus')));
          const retry = page.getByRole('button', { name: app.retry });
          await expect(retry).toBeDisabled();
          await expect(
            page
              .getByRole('alert')
              .filter({ hasText: 'temporarily rate limited' }),
          ).toBeVisible();
          const blocked = reads;
          await page.evaluate(() => window.dispatchEvent(new Event('focus')));
          expect(reads).toBe(blocked);
          limited = false;
          await page.clock.fastForward(1000);
          await retry.click();
          await expect(email).toBeVisible();
          await expect(email).toHaveValue(`actor-${i}@example.test`);
        }
      }
    } finally {
      await Promise.all(contexts.map((context) => context.close()));
    }
  });
}

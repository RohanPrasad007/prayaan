import { expect, test } from '@playwright/test';

test('fleet routes require a connected session without a local demo bypass', async ({
  page,
}) => {
  await page.route('**/api/auth/fleet/get-session*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': 'http://127.0.0.1:3100',
        'access-control-allow-credentials': 'true',
      },
      body: 'null',
    }),
  );
  await page.goto('/vehicles');
  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole('button', { name: /Switch to Local Demo Mode/i }),
  ).toHaveCount(0);
  await expect(page.getByText('OD-02-AB-4471')).toHaveCount(0);
});

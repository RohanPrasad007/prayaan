import { expect, test, type Page } from '@playwright/test';

async function challenge(page: Page) {
  await page.route('https://challenges.cloudflare.com/turnstile/**', (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: "window.turnstile={render:(_target,o)=>{window.controlledChallenge=o;o.callback('controlled-token')},reset:()=>window.controlledChallenge.callback('controlled-retry')};",
    }),
  );
}
async function send(page: Page) {
  await challenge(page);
  await page.route('**/api/auth/email-otp/send-verification-otp', (r) =>
    r.fulfill({ json: { success: true } }),
  );
  await page.goto('/login');
  await page
    .getByLabel('Email', { exact: true })
    .fill('controlled@example.test');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page.getByLabel('Verification code')).toBeFocused();
}

test('OTP target, numeric entry and switch-account recovery retain no preceding identity', async ({
  page,
}) => {
  await send(page);
  await expect(
    page.getByRole('status').filter({ hasText: 'six-digit' }),
  ).toContainText('controlled@example.test');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: 'docs/testing/ux/admin-login-access/after-otp-mobile.png',
    fullPage: true,
  });
  await page.getByLabel('Verification code').fill('12x345');
  await expect(page.getByLabel('Verification code')).toHaveValue('12345');
  await page
    .getByRole('button', { name: 'Use another email', exact: true })
    .click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Verification code')).toHaveCount(0);
  expect(
    await page.evaluate(() => sessionStorage.getItem('vt:admin:pending-email')),
  ).toBeNull();
});

test('wrong code stays recoverable, double submit is blocked and email verification alone never grants access', async ({
  page,
}) => {
  await send(page);
  let calls = 0;
  await page.route('**/api/auth/sign-in/email-otp', async (r) => {
    calls++;
    await new Promise((resolve) => setTimeout(resolve, 250));
    await r.fulfill({ status: 400, json: { code: 'INVALID_OTP' } });
  });
  await page.getByLabel('Verification code').fill('123456');
  await page.locator('form').evaluate((form) => {
    form.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    form.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
  });
  await expect(
    page.getByRole('button', { name: 'Verifying email…', exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'latest email',
  );
  expect(calls).toBe(1);
  await expect(page).toHaveURL(/login$/);
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(
    'controlled@example.test',
  );
  await page.getByLabel('Verification code').fill('654321');
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
});

test('challenge expiry blocks a code request until a fresh challenge; rate limit gives a wait', async ({
  page,
}) => {
  test.skip(
    !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    'Run with a controlled site key and intercepted challenge script.',
  );
  await challenge(page);
  let calls = 0;
  await page.route('**/api/auth/email-otp/send-verification-otp', (r) => {
    calls++;
    return r.fulfill({
      status: 429,
      headers: { 'retry-after': '2' },
      json: { code: 'TOO_MANY_REQUESTS' },
    });
  });
  await page.goto('/login');
  await page
    .getByLabel('Email', { exact: true })
    .fill('controlled@example.test');
  await expect(
    page.getByRole('button', { name: 'Send code', exact: true }),
  ).toBeEnabled();
  await page.evaluate(() =>
    (
      window as unknown as {
        controlledChallenge: { 'expired-callback': () => void };
      }
    ).controlledChallenge['expired-callback'](),
  );
  await expect(
    page.getByRole('button', { name: 'Send code', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText(
      'The security check expired or could not load. Retry it before requesting a code.',
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Retry security check' }).click();
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Too many attempts',
  );
  await expect(
    page.getByRole('button', { name: 'Send code', exact: true }),
  ).toBeDisabled();
  expect(calls).toBe(1);
});

test('failed challenge script can reload without losing the typed email or sending a code', async ({
  page,
}) => {
  test.skip(
    !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    'Requires controlled challenge configuration.',
  );
  let scripts = 0,
    sends = 0;
  await page.route('https://challenges.cloudflare.com/turnstile/**', (r) => {
    scripts++;
    return scripts === 1
      ? r.abort()
      : r.fulfill({
          contentType: 'application/javascript',
          body: "window.turnstile={render:(_t,o)=>o.callback('controlled-token'),reset:()=>{}}",
        });
  });
  await page.route('**/api/auth/email-otp/send-verification-otp', (r) => {
    sends++;
    return r.fulfill({ json: { success: true } });
  });
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('retained@example.test');
  await page.getByRole('button', { name: 'Retry security check' }).click();
  await expect(
    page.getByRole('button', { name: 'Send code', exact: true }),
  ).toBeEnabled();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(
    'retained@example.test',
  );
  expect(scripts).toBe(2);
  expect(sends).toBe(0);
});

test('denied current identity is explicit and switching waits for server sign-out', async ({
  page,
}) => {
  await page.route('**/api/v1/platform/me', (r) =>
    r.fulfill({
      status: 403,
      json: { error: { code: 'PLATFORM_ACCESS_REQUIRED' } },
    }),
  );
  await page.route('**/api/auth/get-session', (r) =>
    r.fulfill({ json: { user: { email: 'current-denied@example.test' } } }),
  );
  let signouts = 0;
  await page.route('**/api/auth/sign-out', (r) => {
    signouts++;
    return r.fulfill({ status: 503, json: {} });
  });
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Access denied', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Signed in as current-denied@example.test', { exact: true }),
  ).toBeVisible();
  for (const [name, width, height] of [
    ['desktop', 1280, 900],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/testing/ux/admin-login-access/after-denied-${name}.png`,
      fullPage: true,
    });
  }
  await expect(
    page.getByRole('navigation', { name: 'Platform navigation' }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Sign out and switch account' })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Server sign-out could not be confirmed',
  );
  await expect(
    page.getByText('Signed in as current-denied@example.test', { exact: true }),
  ).toHaveCount(0);
  expect(signouts).toBe(1);
  await page.route('**/api/auth/sign-out', (r) =>
    r.fulfill({ json: { success: true } }),
  );
  await page.getByRole('button', { name: 'Retry sign-out' }).click();
  await expect(page).toHaveURL(/login$/);
});

test('unavailable denied identity stays unknown, while expired sessions return to sign-in', async ({
  page,
}) => {
  await page.route('**/api/v1/platform/me', (r) =>
    r.fulfill({
      status: 403,
      json: { error: { code: 'PLATFORM_ACCESS_REQUIRED' } },
    }),
  );
  await page.route('**/api/auth/get-session', (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await page.goto('/dashboard');
  await expect(
    page.getByText(
      'Signed-in email is unavailable. Sign out before using another account.',
    ),
  ).toBeVisible();
  await page.route('**/api/v1/platform/me', (r) =>
    r.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED' } } }),
  );
  await page.reload();
  await expect(page).toHaveURL(/login$/);
  await expect(
    page.getByRole('heading', { name: 'Welcome back' }),
  ).toBeVisible();
});

test('login and denied views fit desktop/mobile with keyboard entry and documented screenshots', async ({
  page,
}) => {
  await challenge(page);
  for (const [name, width, height] of [
    ['desktop', 1280, 900],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: 'Welcome back' }),
    ).toBeVisible();
    await page.getByLabel('Email', { exact: true }).focus();
    await expect(page.getByLabel('Email', { exact: true })).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/testing/ux/admin-login-access/after-${name}.png`,
      fullPage: true,
    });
  }
});

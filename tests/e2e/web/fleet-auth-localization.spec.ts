import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function fixture(page: Page) {
  const state = {
    sessions: 0,
    sends: [] as Record<string, unknown>[],
    verifies: [] as Record<string, unknown>[],
    holdSend: undefined as Promise<void> | undefined,
  };
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3100',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,x-vt-app,x-vt-language',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    expect(request.headers()['x-vt-app']).toBe('fleet');
    if (path.endsWith('/get-session')) {
      state.sessions++;
      return reply(null);
    }
    if (path.endsWith('/send-verification-otp')) {
      state.sends.push(request.postDataJSON());
      if (state.holdSend) await state.holdSend;
      return reply({ success: true });
    }
    if (path.endsWith('/sign-in/email-otp')) {
      state.verifies.push(request.postDataJSON());
      return reply(
        {
          code: 'INVALID_OTP',
          message: 'Private English server error must not render',
        },
        400,
      );
    }
    return reply({ error: { code: 'NOT_FOUND' } }, 404);
  });
  return state;
}

test('Fleet locale switches preserve an in-flight email submission and six-digit draft without auth replay', async ({
  page,
}) => {
  const state = await fixture(page);
  let release!: () => void;
  state.holdSend = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto('/login');
  await page
    .getByLabel('Email address', { exact: true })
    .fill('Original_Owner@example.test');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect.poll(() => state.sends.length).toBe(1);
  const sessions = state.sessions;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(page.getByRole('heading', { name: 'साइन इन करें' })).toBeVisible();
  await expect(page.locator('input[type=email]')).toHaveValue(
    'Original_Owner@example.test',
  );
  await expect(
    page.getByRole('button', { name: 'कोड भेजा जा रहा है…' }),
  ).toBeDisabled();
  expect(state.sessions).toBe(sessions);
  expect(state.sends).toHaveLength(1);
  release();
  await expect(page).toHaveURL(/\/verify-otp$/);
  await expect(
    page.getByRole('heading', { name: 'अपना ईमेल सत्यापित करें' }),
  ).toBeVisible();
  for (let index = 0; index < 6; index++)
    await page.locator(`#otp-digit-${index}`).fill(String(index + 1));
  const verifySessions = state.sessions;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN');
  for (let index = 0; index < 6; index++)
    await expect(page.locator(`#otp-digit-${index}`)).toHaveValue(
      String(index + 1),
    );
  expect(state.sessions).toBe(verifySessions);
  expect(state.verifies).toHaveLength(0);
  expect(state.sends).toHaveLength(1);
  await page.getByRole('button', { name: 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ →' }).click();
  await expect(page.locator('#otp-error')).toContainText('ಪರಿಶೀಲನಾ ಕೋಡ್ ತಪ್ಪಾಗಿದೆ');
  await expect(page.locator('#otp-error')).toContainText('INVALID_OTP');
  await expect(page.locator('#otp-error')).not.toContainText(
    'Private English server',
  );
  expect(state.verifies).toEqual([
    { email: 'Original_Owner@example.test', otp: '123456' },
  ]);
  await page.getByTestId('vt-language-selector').selectOption('en');
  await expect(page.locator('#otp-error')).toContainText(
    'Invalid or expired verification code',
  );
  expect(state.verifies).toHaveLength(1);
  expect(state.sends).toHaveLength(1);
});

test('saved Kannada survives reload/focus with pending email but no saved code or automatic sends', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('vt_language') === null)
      localStorage.setItem('vt_language', 'kn');
    localStorage.setItem('fleet_login_email', 'Original_Owner@example.test');
  });
  await page.goto('/verify-otp');
  await expect(
    page.getByRole('heading', { name: 'ನಿಮ್ಮ ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ' }),
  ).toBeVisible();
  await page.locator('#otp-digit-0').fill('7');
  await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('#otp-digit-0')).toHaveValue('7');
  await expect(
    page.getByText('Or•••••@example.test', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN');
  await expect(page.locator('#otp-digit-0')).toHaveValue('');
  expect(state.sends).toHaveLength(0);
  expect(state.verifies).toHaveLength(0);
  await expect(page.getByTestId('vt-language-selector')).toHaveValue('kn');
});

test('localized validation and aria survive small screens without auth traffic and remain accessible', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/login');
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await page.getByRole('button', { name: 'कोड भेजें', exact: true }).click();
  await expect(page.locator('#email-error')).toContainText('ईमेल पता आवश्यक');
  const sessions = state.sessions;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.locator('#email-error')).toContainText('ಇಮೇಲ್ ವಿಳಾಸ ಅಗತ್ಯ');
  expect(state.sessions).toBe(sessions);
  expect(state.sends).toHaveLength(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});

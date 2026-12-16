import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const directory = 'docs/testing/ux/admin-staff-access';
const email = '007rohanprasad@gmail.com';
async function fixture(page: Page) {
  const state = {
    failDirectory: false,
    missing: false,
    mismatch: false,
    lost: false,
    revoked: false,
    role: 'SUPER_ADMIN',
    reads: [] as string[],
    attempts: [] as {
      key: string | undefined;
      body: Record<string, unknown>;
    }[],
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (req.method() !== 'GET') {
      state.attempts.push({
        key: req.headers()['idempotency-key'],
        body: req.postDataJSON(),
      });
      if (state.lost && state.attempts.length === 1)
        return route.abort('failed');
      state.revoked = req.postDataJSON().active === false;
      return route.fulfill({
        json: { data: { replayed: state.attempts.length > 1 } },
      });
    }
    state.reads.push(url.pathname + url.search);
    if (url.pathname.endsWith('/me'))
      return route.fulfill({
        json: {
          data: {
            userId: 'controlled-super',
            email: 'lakshaygoyal5280@gmail.com',
            role: state.role,
          },
        },
      });
    if (url.searchParams.has('email')) {
      const selected = url.searchParams.get('email');
      return route.fulfill({
        json: {
          data: state.missing
            ? null
            : {
                user_id: state.mismatch
                  ? 'wrong-account'
                  : selected === email
                    ? 'controlled-rohan'
                    : 'controlled-super',
                email: selected,
              },
        },
      });
    }
    return state.failDirectory
      ? route.fulfill({
          status: 503,
          json: {
            error: {
              code: 'DIRECTORY_UNAVAILABLE',
              message: 'Untrusted error',
            },
          },
        })
      : route.fulfill({
          json: {
            data: [
              {
                user_id: 'controlled-super',
                email: 'lakshaygoyal5280@gmail.com',
                staff_role: 'SUPER_ADMIN',
                is_active: true,
              },
              {
                user_id: 'controlled-rohan',
                email,
                staff_role: 'ADMIN',
                is_active: !state.revoked,
              },
              {
                user_id: null,
                email: 'niyazumra3@gmail.com',
                staff_role: 'ADMIN',
                is_active: false,
              },
              {
                user_id: null,
                email: 'shivendrasinghkushwah00n@gmail.com',
                staff_role: 'ADMIN',
                is_active: false,
              },
            ],
          },
        });
  });
  return state;
}
async function find(page: Page, account = email) {
  await page.getByLabel('Exact account email', { exact: true }).fill(account);
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await expect(page.getByLabel('Access active', { exact: true })).toBeVisible();
}
test('staff identity and before/after precede reason and explicit confirmation on accessible responsive layouts', async ({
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
    await page.goto('/staff');
    await find(page);
    await expect(
      page.getByText('Current recorded access', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Proposed access', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Save staff access', exact: true }),
    ).toBeDisabled();
    await page
      .getByLabel('Reason', { exact: true })
      .fill('Controlled reason for access review');
    await page.getByRole('checkbox', { name: /I confirm activating/ }).check();
    await expect
      .poll(() =>
        page
          .getByRole('button', { name: 'Save staff access', exact: true })
          .evaluate((el) => getComputedStyle(el).opacity),
      )
      .toBe('1');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const axe = await new AxeBuilder({ page }).include('#admin-main').analyze();
    expect(
      axe.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      ),
    ).toEqual([]);
    await page.screenshot({
      path: `${directory}/after-${view}.png`,
      fullPage: true,
    });
  }
  expect(state.attempts).toHaveLength(0);
});

test('staff lost response locks every action field and retries one exact grant, then supports confirmed activation', async ({
  page,
}) => {
  const state = await fixture(page);
  state.lost = true;
  await page.goto('/staff');
  await find(page);
  await page.getByLabel('Access active', { exact: true }).uncheck();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Controlled temporary access revocation');
  await page.getByRole('checkbox', { name: /I confirm revoking/ }).check();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Updated controlled access revocation');
  await expect(
    page.getByRole('checkbox', { name: /I confirm revoking/ }),
  ).not.toBeChecked();
  await page.getByRole('checkbox', { name: /I confirm revoking/ }).check();
  await page
    .getByRole('button', { name: 'Save staff access', exact: true })
    .click();
  await expect(
    page.getByText(/access change has an unknown outcome/),
  ).toBeVisible();
  for (const control of [
    page.getByLabel('Reason', { exact: true }),
    page.getByLabel('Access active', { exact: true }),
    page.getByRole('checkbox', { name: /I confirm revoking/ }),
    page.getByRole('button', { name: 'Find', exact: true }),
    page.getByRole('button', { name: 'Refresh staff directory', exact: true }),
  ])
    await expect(control).toBeDisabled();
  await page
    .getByRole('button', { name: 'Retry exact access change', exact: true })
    .click();
  await expect(
    page.getByText('Staff access revoked', { exact: true }),
  ).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  expect(state.attempts[0]).toEqual(state.attempts[1]);
  await page.getByLabel('Access active', { exact: true }).check();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Controlled restoration of staff access');
  await page.getByRole('checkbox', { name: /I confirm activating/ }).check();
  await page
    .getByRole('button', { name: 'Save staff access', exact: true })
    .click();
  await expect(
    page.getByText('Staff access saved', { exact: true }),
  ).toBeVisible();
  expect(state.attempts[2].body.active).toBe(true);
  expect(state.attempts[2].key).not.toBe(state.attempts[0].key);
});

test('confirmed change plus failed directory readback refreshes without a duplicate grant', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/staff');
  await find(page);
  await page.getByLabel('Access active', { exact: true }).uncheck();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Controlled revocation with delayed directory');
  await page.getByRole('checkbox', { name: /I confirm revoking/ }).check();
  state.failDirectory = true;
  await page
    .getByRole('button', { name: 'Save staff access', exact: true })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'directory refresh failed',
  );
  await expect(
    page.getByText('Staff access revoked', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save staff access', exact: true }),
  ).toBeDisabled();
  state.failDirectory = false;
  await page
    .getByRole('button', { name: 'Refresh staff directory', exact: true })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  expect(state.attempts).toHaveLength(1);
});

test('wrong accounts, unavailable directory and mismatched identity cannot authorize a grant', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/staff');
  await page.getByLabel('Exact account email').fill('outsider@example.test');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Only the four',
  );
  expect(state.reads.some((p) => p.includes('email='))).toBe(false);
  state.missing = true;
  await page.getByLabel('Exact account email').fill(email);
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'No verified',
  );
  state.missing = false;
  state.mismatch = true;
  await find(page);
  await expect(
    page.getByText('Current access is not confirmed.', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save staff access', exact: true }),
  ).toBeDisabled();
  state.mismatch = false;
  state.failDirectory = true;
  await page
    .getByRole('button', { name: 'Refresh staff directory', exact: true })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'DIRECTORY_UNAVAILABLE',
  );
  expect(state.attempts).toHaveLength(0);
});

test('fixed Super admin protection, language and revoked-session retirement remain enforced', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto('/staff');
  await find(page, 'lakshaygoyal5280@gmail.com');
  await expect(
    page.getByLabel('Access active', { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText('Super admin access is protected and must remain active.'),
  ).toBeVisible();
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(page.getByLabel('खाते का सटीक ईमेल')).toHaveValue(
    'lakshaygoyal5280@gmail.com',
  );
  expect(state.reads.length).toBe(reads);
  state.role = 'ADMIN';
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByRole('button', { name: 'कर्मचारी पहुँच सहेजें', exact: true }),
  ).toHaveCount(0);
  expect(state.attempts).toHaveLength(0);
});

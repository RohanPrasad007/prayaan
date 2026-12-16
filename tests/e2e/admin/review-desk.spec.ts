import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const id = '11111111-1111-4111-8111-111111111111';
async function fixture(page: Page, role = 'ADMIN') {
  const state = { reads: [] as string[], empty: true };
  await page.route('**/api/**', (r) => {
    expect(r.request().method()).toBe('GET');
    const u = new URL(r.request().url()),
      p = u.pathname;
    state.reads.push(p + u.search);
    if (p.endsWith('/me'))
      return r.fulfill({
        status: role === 'NONE' ? 403 : 200,
        json:
          role === 'NONE'
            ? { error: { code: 'PLATFORM_ACCESS_REQUIRED' } }
            : {
                data: {
                  userId: 'controlled-admin',
                  email: 'controlled@example.test',
                  role,
                },
              },
      });
    if (p.endsWith('/get-session')) return r.fulfill({ json: null });
    if (p.endsWith('/ratings/' + id) || p.endsWith('/eway/' + id))
      return r.fulfill({
        json: {
          data: {
            id,
            consignment_id: id,
            consignment_ref: 'Controlled cargo',
            status: 'HIDDEN',
            version: 1,
            revisions: [],
            events: [],
          },
        },
      });
    return r.fulfill({
      json: {
        data: state.empty
          ? []
          : [
              {
                id,
                consignment_ref: 'Controlled cargo',
                status: 'HIDDEN',
                subject_name: 'Controlled Fleet',
                version: 1,
              },
            ],
        nextOffset: null,
      },
    });
  });
  return state;
}
for (const role of ['ADMIN', 'SUPER_ADMIN'])
  test(`${role}: landing explains distinct decisions without requesting queue counts or inventing freshness`, async ({
    page,
  }) => {
    const state = await fixture(page, role);
    await page.goto('/review-desk');
    await expect(
      page.getByRole('heading', { name: 'Review Desk', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(
        'Queue totals and checked-at times are not available here.',
        { exact: false },
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        'A document approval alone does not approve the Driver or vehicle.',
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('link', {
        name: 'Open Driver and vehicle queue',
        exact: true,
      }),
    ).toHaveAttribute('href', '/verifications');
    await expect(
      page.getByRole('link', { name: 'Party e-way review', exact: true }),
    ).toHaveAttribute('href', '/review-desk/eway');
    await expect(
      page.getByRole('link', { name: 'Rating moderation', exact: true }),
    ).toHaveAttribute('href', '/review-desk/ratings');
    const reads = [...state.reads];
    await page.getByTestId('vt-language-selector').selectOption('hi');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await page.getByTestId('vt-language-selector').selectOption('kn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN');
    expect(state.reads).toEqual(reads);
    expect(state.reads.every((r) => r.endsWith('/me'))).toBe(true);
  });
for (const kind of ['eway', 'ratings'] as const)
  test(`${kind}: status/page survive queue → detail → queue; foreign returns are rejected`, async ({
    page,
  }) => {
    const state = await fixture(page);
    state.empty = false;
    const status = kind === 'eway' ? 'REJECTED' : 'HIDDEN';
    await page.goto(`/review-desk/${kind}?status=${status}&offset=25`);
    await page
      .getByRole('link', { name: 'Controlled cargo', exact: true })
      .click();
    await expect(
      page.getByRole('link', { name: 'Back to queue', exact: true }),
    ).toHaveAttribute(
      'href',
      `/review-desk/${kind}?status=${status}&offset=25`,
    );
    await page
      .getByRole('link', { name: 'Back to queue', exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/${kind}\\?status=${status}&offset=25$`),
    );
    expect(
      state.reads.some(
        (r) => r.includes(`status=${status}`) && r.includes('offset=25'),
      ),
    ).toBe(true);
    await page.goto(
      `/review-desk/${kind}/${id}?returnTo=${encodeURIComponent('https://evil.test/private')}`,
    );
    await expect(
      page.getByRole('link', { name: 'Back to queue', exact: true }),
    ).toHaveAttribute('href', `/review-desk/${kind}`);
  });
test('nonstaff cannot see the desk or load review queues', async ({ page }) => {
  const state = await fixture(page, 'NONE');
  await page.goto('/review-desk');
  await expect(
    page.getByRole('heading', { name: 'Access denied', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Review Desk', exact: true }),
  ).toHaveCount(0);
  expect(
    state.reads.every((r) => r.endsWith('/me') || r.endsWith('/get-session')),
  ).toBe(true);
});
test('queue entry loads current empty records; desktop/mobile cards are accessible and responsive', async ({
  page,
}) => {
  await fixture(page);
  for (const [name, width, height] of [
    ['desktop', 1280, 900],
    ['mobile', 390, 844],
    ['small-mobile', 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/review-desk');
    await expect(
      page.getByRole('heading', { name: 'Review Desk', exact: true }),
    ).toBeVisible();
    const action = page.getByRole('link', {
      name: 'Open Driver and vehicle queue',
      exact: true,
    });
    await action.focus();
    await expect(action).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/testing/ux/admin-review-desk/after-${name}.png`,
      fullPage: true,
    });
  }
  const axe = await new AxeBuilder({ page }).include('#admin-main').analyze();
  expect(
    axe.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    ),
  ).toEqual([]);
  await page
    .getByRole('link', { name: 'Party e-way review', exact: true })
    .click();
  await expect(
    page.getByText('No records match these filters.', { exact: true }),
  ).toBeVisible();
});

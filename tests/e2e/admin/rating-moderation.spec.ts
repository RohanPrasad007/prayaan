import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
const id = '11111111-1111-4111-8111-111111111111';
const directory = 'docs/testing/ux/admin-rating-moderation';
async function fixture(page: Page) {
  const state = {
    writes: [] as Record<string, unknown>[],
    conflict: false,
    record: {
      id,
      consignment_id: id,
      consignment_ref: 'CONTROLLED-CARGO',
      subject_name: 'Controlled subject',
      reviewer_name: 'Controlled author',
      overall: 4,
      version: 2,
      status: 'PUBLISHED',
      comment:
        'Original controlled review. ' +
        'Long source text remains unchanged. '.repeat(12),
      revisions: [
        {
          version: 1,
          status: 'HIDDEN',
          change_reason: 'Original historical moderation reason',
          created_at: '2026-12-10T12:00:00Z',
        },
      ],
    },
  };
  await page.route('**/api/v1/platform/**', (route) => {
    const path = new URL(route.request().url()).pathname;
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
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      state.writes.push(body);
      if (state.conflict)
        return route.fulfill({
          status: 409,
          json: {
            error: {
              code: 'RATING_VERSION_CONFLICT',
              message: 'Controlled version conflict',
            },
          },
        });
      state.record.status = body.status;
      state.record.version++;
      return route.fulfill({
        json: {
          data: {
            id,
            status: state.record.status,
            version: state.record.version,
          },
        },
      });
    }
    if (path.endsWith(`/ratings/${id}`))
      return route.fulfill({ json: { data: state.record } });
    if (path.endsWith('/ratings'))
      return route.fulfill({
        json: { data: [state.record], nextOffset: null },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  return state;
}
test('rating moderation keeps long original review, visibility and revision context readable', async ({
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
    await page.goto('/review-desk/ratings');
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
    await expect(page.getByLabel('Reason', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Controlled subject', exact: true }),
    ).toBeVisible();
    await expect(page.locator('blockquote')).toHaveText(state.record.comment);
    await expect(
      page.getByText('Revision 1 · HIDDEN', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Original historical moderation reason', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(
        'Decision for Controlled subject · CONTROLLED-CARGO · revision 2.',
        { exact: true },
      ),
    ).toBeVisible();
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
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `${directory}/after-detail-${view}.png`,
      fullPage: true,
    });
  }
  expect(state.writes).toHaveLength(0);
});

test('rating hide and restore explain visibility and send only exact versioned moderation actions', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto(`/review-desk/ratings/${id}`);
  await expect(
    page.getByText('Hide removes this rating from public view.', {
      exact: false,
    }),
  ).toBeVisible();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Controlled moderation reason');
  await expect(
    page.getByRole('button', { name: 'Confirm decision' }),
  ).toBeDisabled();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(
    page.getByText(
      'Decision for Controlled subject · CONTROLLED-CARGO · revision 3.',
      { exact: true },
    ),
  ).toBeVisible();
  expect(state.writes).toEqual([
    {
      status: 'HIDDEN',
      reason: 'Controlled moderation reason',
      expectedVersion: 2,
    },
  ]);
  await page.getByLabel('Decision', { exact: true }).selectOption('PUBLISHED');
  await expect(
    page.getByText('Publish restores this rating to public view.', {
      exact: false,
    }),
  ).toBeVisible();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Controlled restoration reason');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(
    page.getByText(
      'Decision for Controlled subject · CONTROLLED-CARGO · revision 4.',
      { exact: true },
    ),
  ).toBeVisible();
  expect(state.writes[1]).toEqual({
    status: 'PUBLISHED',
    reason: 'Controlled restoration reason',
    expectedVersion: 3,
  });
  expect(state.record.comment).toContain('Original controlled review.');
});

test('rating revision conflict does not pretend to change public visibility', async ({
  page,
}) => {
  const state = await fixture(page);
  state.conflict = true;
  await page.goto(`/review-desk/ratings/${id}`);
  await page
    .getByLabel('Reason', { exact: true })
    .fill('Controlled conflict reason');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'RATING_VERSION_CONFLICT' }),
  ).toBeVisible();
  expect(state.record.status).toBe('PUBLISHED');
  expect(state.writes).toHaveLength(1);
});

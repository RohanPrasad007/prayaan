import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('fleet sign-in has no automatically detected WCAG A or AA violations', async ({
  page,
}) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});

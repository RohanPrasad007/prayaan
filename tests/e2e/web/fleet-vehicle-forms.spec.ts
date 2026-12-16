import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fixture } from './helpers/fleet-identity';
const biz = '11111111-1111-4111-8111-111111111111';
const vid = '55555555-5555-4555-8555-555555555555';
async function formFixture(page: Page, locked = false) {
  await fixture(page);
  const state = {
    fail: true,
    unknown: false,
    length: locked ? (null as number | null) : 6.2,
    writes: [] as { path: string; body: Record<string, unknown> }[],
  };
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status === 200
            ? { data }
            : {
                error: {
                  code: 'FIT_RECHECK_REQUIRED',
                  message: 'Assigned cargo fit could not be confirmed.',
                },
              },
        ),
      });
    if (path.startsWith('/api/v1/reference/vehicle-')) return reply([]);
    if (
      path === `/api/v1/vehicles/${vid}` &&
      route.request().method() === 'GET'
    )
      return reply({
        id: vid,
        owner_business_id: biz,
        registration_number: 'KA01AB1234',
        body_type: 'Open body',
        payload_kg: 12000,
        volume_m3: 32.5,
        max_cargo_length_m: state.length,
        status: 'AVAILABLE',
        verification_status: 'PENDING_REVIEW',
        specificationEditLocked: state.unknown ? undefined : locked,
        missingLengthCompletionAvailable: locked && state.length == null,
      });
    if (
      path.startsWith('/api/v1/vehicles') &&
      route.request().method() !== 'GET'
    ) {
      const body = route.request().postDataJSON();
      state.writes.push({ path, body });
      if (state.fail) return reply(null, 409);
      state.length = Number(body.maxCargoLengthM ?? state.length);
      return reply({
        id: vid,
        owner_business_id: biz,
        registration_number: 'KA01AB1234',
        body_type: 'Open body',
        payload_kg: 12000,
        volume_m3: 32.5,
        max_cargo_length_m: state.length,
        status: 'AVAILABLE',
        verification_status: 'PENDING_REVIEW',
      });
    }
    return route.fallback();
  });
  return state;
}
test('vehicle forms controlled visual baseline', async ({ page }) => {
  await formFixture(page);
  const phase = process.env.VT_VEHICLE_FORMS_SCREENSHOTS ?? 'after';
  for (const [name, url] of [
    ['add', '/vehicles/add'],
    ['edit', `/vehicles/${vid}/edit`],
  ]) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url);
    await expect(page.getByTestId(`${name}-vehicle-page`)).toBeVisible();
    await page.screenshot({
      path: `../output/fleet-vehicle-forms/${phase}-${name}-desktop.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: `../output/fleet-vehicle-forms/${phase}-${name}-mobile.png`,
      fullPage: true,
    });
  }
});

async function fillAdd(page: Page) {
  await page.getByTestId('add-vehicle-registration').fill('KA01AB1234');
  await page.getByLabel('Body description', { exact: true }).fill('Open body');
  await page
    .getByLabel('Usable cargo length (m) *', { exact: true })
    .fill('6.2');
  await page.getByTestId('add-vehicle-payload').fill('12.345');
  await page.getByTestId('add-vehicle-volume').fill('32.5');
  await page.getByTestId('add-vehicle-package-capacity').fill('20');
}
async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .include('[data-testid$="-vehicle-page"]')
    .analyze();
  expect(results.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test('new vehicle validates declarations, retains a failed draft and submits physical units', async ({
  page,
}) => {
  const state = await formFixture(page);
  await page.goto('/vehicles/add');
  await expect(page.getByTestId('save-vehicle-btn')).toBeEnabled();
  await page.getByTestId('save-vehicle-btn').click();
  await expect(page.getByTestId('reg-error')).toBeVisible();
  expect(state.writes).toHaveLength(0);
  await fillAdd(page);
  await expect(page.getByText('12.345 tonnes = 12,345 kg')).toBeVisible();
  await page.getByTestId('save-vehicle-btn').click();
  await expect.poll(() => state.writes.length).toBe(1);
  await expect(page.getByTestId('add-vehicle-payload')).toHaveValue('12.345');
  await expect(page.getByTestId('save-vehicle-btn')).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page);
  state.fail = false;
  await page.getByTestId('save-vehicle-btn').click();
  await expect(page).toHaveURL(/\/vehicles$/);
  expect(state.writes[1].body).toMatchObject({
    payloadKg: 12345,
    volumeM3: 32.5,
    maxCargoLengthM: 6.2,
    packageCapacity: 20,
  });
});
test('idle edit works without model metadata and retains draft after refusal', async ({
  page,
}) => {
  const state = await formFixture(page);
  await page.goto(`/vehicles/${vid}/edit`);
  await expect(
    page.getByText('Idle vehicle · specification editing available'),
  ).toBeVisible();
  await expect(page.getByTestId('edit-vehicle-registration')).toHaveAttribute(
    'readonly',
    '',
  );
  await page.getByTestId('edit-vehicle-payload').fill('0.07');
  await expect(page.getByText('0.07 tonnes = 70 kg')).toBeVisible();
  await page.getByTestId('save-vehicle-edit-btn').click();
  await expect.poll(() => state.writes.length).toBe(1);
  await expect(page.getByTestId('edit-vehicle-payload')).toHaveValue('0.07');
  await expect(page.getByTestId('save-vehicle-edit-btn')).toBeEnabled();
  await audit(page);
  await page.getByTestId('edit-vehicle-payload').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('edit-vehicle-volume')).toBeFocused();
  state.fail = false;
  await page.getByTestId('save-vehicle-edit-btn').click();
  await expect(page).toHaveURL(/\/vehicles\/KA01AB1234$/);
  expect(state.writes[1].body).toMatchObject({ payloadKg: 70, volumeM3: 32.5 });
});
const note =
  'Measured the internal cargo bay and reviewed all assigned cargo fit.';
test('assigned completion stays separate and preserves note on failed recheck', async ({
  page,
}) => {
  const state = await formFixture(page, true);
  await page.goto(`/vehicles/${vid}/edit`);
  await expect(
    page.getByText('Assigned vehicle · specifications locked'),
  ).toBeVisible();
  await expect(page.getByTestId('save-vehicle-edit-btn')).toHaveCount(0);
  await expect(page.getByTestId('edit-vehicle-payload')).toHaveCount(0);
  const length = page.getByLabel('Usable cargo length (m)', { exact: true });
  const action = page.getByRole('button', {
    name: 'Complete missing length and recheck assignment',
  });
  await length.fill('5.5');
  await expect(action).toBeDisabled();
  await page.getByRole('textbox').fill(note);
  await page.getByRole('checkbox').check();
  await length.fill('6.2');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await action.click();
  await expect.poll(() => state.writes.length).toBe(1);
  await expect(
    page.getByTestId('edit-vehicle-page').getByRole('alert'),
  ).toContainText('Refresh the vehicle');
  await expect(page.getByRole('textbox')).toHaveValue(note);
  await expect(length).toHaveValue('6.2');
  expect(state.writes[0]).toEqual({
    path: `/api/v1/vehicles/${vid}/complete-cargo-length`,
    body: { maxCargoLengthM: 6.2, auditNote: note, measuredAndReviewed: true },
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: '../output/fleet-vehicle-forms/after-assigned-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: '../output/fleet-vehicle-forms/after-assigned-mobile.png',
    fullPage: true,
  });
});
test('confirmed completion reports outcome and reloads authoritative state', async ({
  page,
}) => {
  const state = await formFixture(page, true);
  state.fail = false;
  await page.goto(`/vehicles/${vid}/edit`);
  await page.getByLabel('Usable cargo length (m)', { exact: true }).fill('6.2');
  await page.getByRole('textbox').fill(note);
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', {
      name: 'Complete missing length and recheck assignment',
    })
    .click();
  await expect(page.getByRole('status')).toContainText(
    'Measured length saved.',
  );
  await expect(
    page.getByRole('button', {
      name: 'Complete missing length and recheck assignment',
    }),
  ).toHaveCount(0);
  expect(state.writes).toHaveLength(1);
});
test('unknown assignment flags fail closed with explicit recovery', async ({
  page,
}) => {
  const state = await formFixture(page);
  state.unknown = true;
  await page.goto(`/vehicles/${vid}/edit`);
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'assignment status could not be confirmed' }),
  ).toContainText('assignment status could not be confirmed');
  await expect(page.getByTestId('save-vehicle-edit-btn')).toHaveCount(0);
  state.unknown = false;
  await page.getByRole('button', { name: 'Retry vehicle' }).click();
  await expect(page.getByTestId('save-vehicle-edit-btn')).toBeEnabled();
  expect(state.writes).toHaveLength(0);
});

import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fixture } from './helpers/fleet-identity';
const biz = '11111111-1111-4111-8111-111111111111';
const vid = '55555555-5555-4555-8555-555555555555';
const aid = '44444444-4444-4444-8444-444444444444';
const did = '66666666-6666-4666-8666-666666666666';
async function vehiclesFixture(page: Page) {
  const identity = await fixture(page);
  const state = {
    forbidden: false,
    assignmentsFail: false,
    documentsFail: false,
    fileFail: true,
    approved: false,
    expired: false,
    reads: [] as string[],
    writes: [] as string[],
    vehicles: [
      {
        id: vid,
        owner_business_id: biz,
        registration_number: 'KA01AB1234',
        body_type: 'OPEN',
        payload_kg: 12345,
        volume_m3: 32.75,
        max_cargo_length_m: null,
        status: 'AVAILABLE',
        verification_status: 'PENDING_REVIEW',
        created_at: '2026-12-14T00:00:00Z',
        specificationEditLocked: true,
        missingLengthCompletionAvailable: true,
      },
      {
        id: '77777777-7777-4777-8777-777777777777',
        owner_business_id: biz,
        registration_number: 'MH02CD5678',
        body_type: 'OPEN',
        payload_kg: 19000,
        volume_m3: 46,
        max_cargo_length_m: 6.2,
        status: 'MAINTENANCE',
        verification_status: 'VERIFIED',
        created_at: '2026-12-12T00:00:00Z',
        specificationEditLocked: false,
      },
    ],
  };
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === 'GET') state.reads.push(path);
    else state.writes.push(path);
    const reply = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status === 200
            ? { data }
            : {
                error: {
                  code: 'CONTROLLED_UNAVAILABLE',
                  message: 'Private source detail',
                },
              },
        ),
      });
    if (path === '/api/v1/vehicles') return reply(state.vehicles);
    if (path === `/api/v1/vehicles/${vid}`)
      return reply(state.vehicles[0], state.forbidden ? 403 : 200);
    if (path === '/api/v1/assignments')
      return state.assignmentsFail
        ? reply(null, 503)
        : reply([
            {
              id: aid,
              trip_id: '33333333-3333-4333-8333-333333333333',
              owner_business_id: biz,
              vehicle_id: vid,
              vehicle_registration: 'KA01AB1234',
              driver_name: 'Original Driver',
              status: 'ACKNOWLEDGED',
              public_ref: 'ASN-Original-001',
            },
          ]);
    if (path === '/api/v1/documents')
      return state.documentsFail
        ? reply(null, 503)
        : reply([
            {
              id: did,
              entity_id: vid,
              entity_type: 'VEHICLE',
              kind: 'REGISTRATION_CERTIFICATE',
              file_name: 'Original RC.pdf',
              status: 'REJECTED',
              created_at: '2026-12-14T00:00:00Z',
              uploaded_at: '2026-12-14T00:00:00Z',
              reviewState: {
                submissionStatus: 'PENDING_REVIEW',
                isLatestSubmission: true,
                manualReview: {
                  decision:
                    state.expired || state.approved
                      ? 'MANUALLY_REVIEWED'
                      : 'REJECTED',
                  reason: 'Original scan is unreadable',
                  reviewedAt: '2026-12-14T01:00:00Z',
                  expiresOn: state.expired
                    ? '2020-12-01'
                    : state.approved
                      ? '2030-12-31'
                      : null,
                  expired: state.expired,
                },
                entityApproval: {
                  status: 'PENDING',
                  documentsCurrent: false,
                  ready: false,
                  blockers: ['Admin review required'],
                },
                officialVerification: false,
              },
            },
          ]);
    if (path.startsWith('/api/v1/verification-feedback/'))
      return reply({
        status: 'PENDING',
        decision: null,
        reason: null,
        decidedAt: null,
        officialVerification: false,
      });
    if (path === `/api/v1/documents/${did}/download`)
      return state.fileFail
        ? reply(null, 503)
        : reply({
            documentId: did,
            signedReadUrl: `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/private/controlled.pdf?token=synthetic`,
            expiresInSeconds: 300,
          });
    return route.fallback();
  });
  return { ...identity, state };
}
test('vehicle list and detail controlled visual baseline', async ({ page }) => {
  await vehiclesFixture(page);
  const phase = process.env.VT_VEHICLES_SCREENSHOTS ?? 'after';
  await page.goto('/vehicles');
  await expect(page.getByTestId('vehicles-page')).toBeVisible();
  await page.screenshot({
    path: `../output/fleet-vehicles/${phase}-list-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../output/fleet-vehicles/${phase}-list-mobile.png`,
    fullPage: true,
  });
  await page.goto(`/vehicles/${vid}`);
  await expect(page.getByTestId('vehicle-detail-page')).toBeVisible();
  await page.screenshot({
    path: `../output/fleet-vehicles/${phase}-detail-mobile.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../output/fleet-vehicles/${phase}-detail-desktop.png`,
    fullPage: true,
  });
});

test('vehicle roster distinguishes approval, assigned idle status and maintenance without rounding or losing scope', async ({
  page,
}) => {
  const { state } = await vehiclesFixture(page);
  await page.goto('/vehicles');
  const row = page.getByTestId('vehicle-row-KA01AB1234');
  await expect(
    row.getByRole('link', { name: 'ASN-Original-001' }),
  ).toHaveAttribute('href', `/assignments/${aid}`);
  await expect(page.getByTestId('filter-tab-available')).toContainText('0');
  await expect(row).toContainText('12,345 kg / 12.345 t');
  await expect(row).toContainText('32.75 m³');
  await expect(row).toContainText('Not recorded');
  await page.getByTestId('filter-tab-unavailable').click();
  await expect(page.getByTestId('vehicle-row-MH02CD5678')).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.getByTestId('vehicle-search-input').fill('no-match');
  await expect(page.getByTestId('vehicle-row-MH02CD5678')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByTestId('vehicle-row-MH02CD5678')).toBeVisible();
  await page.getByTestId('filter-tab-all').click();
  await page.setViewportSize({ width: 320, height: 844 });
  const reads = state.reads.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByTestId('vehicles-page')).toHaveAttribute(
    'lang',
    'kn-IN',
  );
  await expect(row.getByText('KA01AB1234', { exact: true })).toBeVisible();
  expect(state.reads.length).toBe(reads);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const result = await new AxeBuilder({ page })
    .include('[data-testid=vehicles-page]')
    .analyze();
  expect(result.violations).toEqual([]);
  expect(state.writes).toHaveLength(0);
});
test('vehicle detail keeps the current rejection, blocking assignment and safe preview recovery separate from approval', async ({
  page,
}) => {
  const { state } = await vehiclesFixture(page);
  await page.goto(`/vehicles/${vid}`);
  await expect(page.getByTestId('vehicle-detail-page')).toBeVisible();
  await expect(
    page.getByRole('link', { name: /ASN-Original-001/ }),
  ).toHaveAttribute('href', `/assignments/${aid}`);
  await expect(page.getByTestId('toggle-availability-btn')).toBeDisabled();
  await expect(page.getByTestId('set-maintenance-btn')).toBeDisabled();
  await expect(page.getByTestId('edit-vehicle-btn')).toHaveAttribute(
    'href',
    `/vehicles/${vid}/edit`,
  );
  await expect(page.getByTestId('vehicle-action-queue')).toContainText(
    'Registration Certificate (RC)',
  );
  await expect(
    page.getByTestId('document-action-REGISTRATION_CERTIFICATE'),
  ).toContainText('Original scan is unreadable');
  await page.getByRole('button', { name: 'Preview file' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Document could not be opened' }),
  ).toBeVisible();
  await expect(page.getByTestId('vehicle-detail-page')).not.toContainText(
    'Private source detail',
  );
  state.fileFail = false;
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6R0AAAAASUVORK5CYII=',
    'base64',
  );
  await page.route(
    'https://aqziacloliklfqxvtzjj.supabase.co/storage/**',
    (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: png }),
  );
  await page.getByRole('button', { name: 'Preview file' }).click();
  const image = page.getByRole('img', { name: 'Original RC.pdf' });
  await expect(image).toBeVisible();
  expect(await image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(
    1,
  );
  await expect(
    page.getByRole('link', { name: 'Download checked file' }),
  ).toHaveAttribute('download', 'Original RC.png');
  state.fileFail = true;
  await page.getByRole('button', { name: 'Preview file' }).click();
  await expect(image).toHaveCount(0);
  state.fileFail = false;
  await page.getByRole('button', { name: 'Preview file' }).click();
  await expect(image).toBeVisible();
  await page.getByRole('button', { name: 'Close preview' }).click();
  await expect(image).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const result = await new AxeBuilder({ page })
    .include('[data-testid=vehicle-detail-page]')
    .analyze();
  expect(result.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(state.writes).toHaveLength(0);
});
test('document outage remains unknown and an explicit retry restores source evidence without showing missing as confirmed', async ({
  page,
}) => {
  const { state } = await vehiclesFixture(page);
  state.documentsFail = true;
  await page.goto(`/vehicles/${vid}`);
  await expect(page.getByTestId('vehicle-detail-page')).toBeVisible();
  await expect(page.getByTestId('vehicle-action-queue')).toContainText(
    'Documents could not be checked',
  );
  await expect(page.getByTestId('vehicle-action-queue')).not.toContainText(
    'Missing document',
  );
  await expect(page.getByText('Original RC.pdf', { exact: true })).toHaveCount(
    0,
  );
  state.documentsFail = false;
  await page.getByRole('button', { name: 'Refresh review status' }).click();
  await expect(
    page.getByText('Original RC.pdf', { exact: true }),
  ).toBeVisible();
  expect(state.writes).toHaveLength(0);
});
test('a denied vehicle detail cannot fall back to the roster and expose a private document', async ({
  page,
}) => {
  const { state } = await vehiclesFixture(page);
  state.forbidden = true;
  await page.goto(`/vehicles/${vid}`);
  await expect(page.getByTestId('vehicle-detail-loading')).toHaveCount(0);
  await expect(page.getByTestId('vehicle-detail-page')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'KA01AB1234' })).toHaveCount(
    0,
  );
  await expect(page.getByRole('button', { name: 'Preview file' })).toHaveCount(
    0,
  );
  expect(state.reads.filter((p) => p === '/api/v1/documents')).toHaveLength(0);
  expect(state.writes).toHaveLength(0);
});

test('a passing document is distinct from full approval and expiry removes it from current passing reviews', async ({
  page,
}) => {
  const { state } = await vehiclesFixture(page);
  state.approved = true;
  await page.goto(`/vehicles/${vid}`);
  await expect(page.getByText('1 / 4 CURRENT MANUAL REVIEWS')).toBeVisible();
  await expect(
    page.getByText('Pending Admin Verification', { exact: true }),
  ).toBeVisible();
  state.expired = true;
  await page.getByRole('button', { name: 'Refresh review status' }).click();
  await expect(page.getByText('0 / 4 CURRENT MANUAL REVIEWS')).toBeVisible();
  await expect(
    page.getByTestId('document-action-REGISTRATION_CERTIFICATE'),
  ).toContainText('Expired');
  await expect(
    page.getByTestId('document-action-REGISTRATION_CERTIFICATE'),
  ).toContainText('2020-12-01');
  expect(state.writes).toHaveLength(0);
});

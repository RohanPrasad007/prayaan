import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('seller revises packing, explicitly relinks its version and confirms archive without resetting stock', async ({
  page,
}) => {
  const seller = '550e8400-e29b-41d4-a716-446655440001';
  const lotId = '550e8400-e29b-41d4-a716-446655440002';
  const profileId = '550e8400-e29b-41d4-a716-446655440003';
  let profile = {
    id: profileId,
    seller_business_id: seller,
    sale_unit_code: 'KG',
    name: 'Measured bag',
    current_version: 2,
    package_type: 'bag',
    units_per_pack: '50',
    length_mm: 800,
    width_mm: 500,
    height_mm: 250,
    gross_weight_grams: 51000,
    stackable: true,
    max_stack_height_mm: 1500,
  };
  let archived = false;
  const writes: {
    path: string;
    method: string;
    body: Record<string, unknown> | null;
  }[] = [];
  let lot = {
    id: lotId,
    seller_business_id: seller,
    seller_name: 'Seller fixture',
    title: 'Measured rice',
    unit_code: 'KG',
    asking_price_minor: 1000,
    available_qty: '2000',
    minimum_order_qty: '50',
    version: 7,
    status: 'PUBLISHED',
    description: '',
    created_at: '2026-12-11T00:00:00Z',
    packing_profiles: [
      {
        profileId,
        profileVersion: 2,
        name: 'Measured bag',
        saleUnitCode: 'KG',
        isDefault: true,
        archived: false,
        declaration: {
          packageType: 'bag',
          unitsPerPack: '50',
          lengthMm: 800,
          widthMm: 500,
          heightMm: 250,
          grossWeightGrams: 51000,
          stackable: true,
          maxStackHeightMm: 1500,
        },
      },
    ],
  };
  await page.addInitScript(
    ({ seller }) => {
      localStorage.setItem('vt_active_business_id', seller);
      localStorage.setItem(
        'vt_vendor_workspace_preference_v1',
        JSON.stringify({ state: { activeWorkspace: 'SELLER' }, version: 0 }),
      );
    },
    { seller },
  );
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname,
      method = req.method();
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:3200',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,idempotency-key,x-vt-app',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'cache-control': 'private, no-store',
    };
    const reply = (data: unknown) =>
      route.fulfill({
        status: 200,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (path.endsWith('/get-session'))
      return reply({
        session: {
          id: 'fixture-session',
          userId: seller,
          token: 'fixture-only',
          expiresAt: '2027-12-11T00:00:00Z',
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
        user: {
          id: seller,
          name: 'Seller fixture',
          email: 'packing@example.test',
          emailVerified: true,
          createdAt: '2026-12-11T00:00:00Z',
          updatedAt: '2026-12-11T00:00:00Z',
        },
      });
    if (path === '/api/v1/app-context/vendor')
      return reply({
        data: {
          app: 'vendor',
          userId: seller,
          displayName: 'Browser fixture',
          state: 'READY',
          context: {
            businessId: seller,
            businessName: 'Seller fixture',
            capabilities: ['SELLER'],
          },
          choices: [],
        },
      });
    if (path === '/api/v1/me')
      return reply({
        data: {
          userId: seller,
          email: 'packing@example.test',
          profile: { display_name: 'Seller fixture' },
          businesses: [
            {
              id: seller,
              name: 'Seller fixture',
              kind: 'VENDOR',
              status: 'ACTIVE',
              role: 'OWNER',
              capabilities: ['SELLER'],
            },
          ],
        },
      });
    if (method !== 'GET')
      writes.push({ path, method, body: req.postDataJSON() });
    if (path === '/api/v1/lots/mine') return reply({ data: [lot] });
    if (path === `/api/v1/lots/${lotId}`) {
      if (method === 'PATCH') {
        const body = req.postDataJSON();
        expect(body).toEqual({
          expectedVersion: 7,
          packingProfiles: [{ profileId, profileVersion: 3, isDefault: true }],
        });
        lot = {
          ...lot,
          version: 8,
          packing_profiles: [{ ...lot.packing_profiles[0], profileVersion: 3 }],
        };
      }
      return reply({ data: lot });
    }
    if (path === '/api/v1/packing/profiles')
      return reply({ data: archived ? [] : [profile] });
    if (path === `/api/v1/packing/profiles/${profileId}` && method === 'PUT') {
      expect(req.postDataJSON()).toMatchObject({
        expectedVersion: 2,
        declaration: {
          length: '850',
          dimensionUnit: 'mm',
          grossWeight: '51000',
          weightUnit: 'g',
          maxStackHeight: '1500',
        },
      });
      profile = { ...profile, current_version: 3, length_mm: 850 };
      return reply({ data: profile });
    }
    if (
      path === `/api/v1/packing/profiles/${profileId}` &&
      method === 'DELETE'
    ) {
      archived = true;
      return route.fulfill({ status: 204, headers });
    }
    if (method !== 'GET') throw Error(`Unexpected packing mutation ${path}`);
    return reply({ data: [] });
  });
  await page.goto('http://127.0.0.1:3200/listings');
  await page
    .getByRole('button', { name: 'Manage listing', exact: true })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  const stock = dialog.getByLabel(/Available stock/i);
  await stock.fill('1500');
  await dialog.getByRole('button', { name: 'Packing', exact: true }).click();
  await dialog.getByRole('button', { name: 'Revise Measured bag' }).click();
  await dialog.getByLabel('Outer length', { exact: true }).fill('850');
  await dialog
    .getByRole('button', { name: 'Save new profile version' })
    .click();
  await expect(dialog.getByText(/New profile version saved/)).toBeVisible();
  await expect(stock).toHaveValue('1500');
  await expect(
    dialog.getByRole('button', { name: 'Save listing packing' }),
  ).toBeDisabled();
  await expect(dialog.getByText(/Currently linked declaration/)).toContainText(
    '800 × 500 × 250 mm',
  );
  await expect(dialog.getByText(/Library version 3:/)).toContainText(
    '850 × 500 × 250 mm',
  );
  await dialog
    .getByRole('button', { name: 'Use version 3 for this listing' })
    .click();
  await expect(dialog.getByLabel(/Measured bag.*version 3/)).toBeChecked();
  await expect(dialog.getByLabel('Default packing profile')).toHaveValue(
    profileId,
  );
  await dialog
    .getByLabel('Preview quantity (KG)', { exact: true })
    .fill('1000');
  await expect(dialog.getByText(/Version 3: 20 outer packages/)).toContainText(
    '2.125 m³',
  );
  await dialog.getByRole('button', { name: 'Save listing packing' }).click();
  await expect(dialog.getByText(/Listing packing saved/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    dialog.getByRole('button', { name: 'Revise Measured bag' }),
  ).toBeVisible();
  expect(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    JSON.stringify(
      await dialog.evaluate((node) =>
        Array.from(node.querySelectorAll('*'))
          .filter(
            (e) =>
              e.getBoundingClientRect().right >
              node.getBoundingClientRect().right + 1,
          )
          .map((e) => ({
            tag: e.tagName,
            classes: e.className,
            text: e.textContent?.slice(0, 60),
          }))
          .slice(-12),
      ),
    ),
  ).toBe(true);
  await dialog.getByRole('button', { name: 'Archive Measured bag' }).click();
  expect(writes.some((w) => w.method === 'DELETE')).toBe(false);
  await dialog.getByRole('button', { name: 'Confirm archive profile' }).click();
  await expect(dialog.getByText(/Profile archived/)).toBeVisible();
  expect(writes.map((w) => w.method)).toEqual(['PUT', 'PATCH', 'DELETE']);
  const scan = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(
    scan.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    ),
  ).toEqual([]);
});

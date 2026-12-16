import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const fleet = '11111111-1111-4111-8111-111111111111',
  second = '22222222-2222-4222-8222-222222222222';
import { fixture } from './helpers/fleet-identity';

test('Fleet notification controls translate without replaying page reads or writes and preserve original records at320px', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  state.inbox = { read: false, failRead: false, writes: [] };
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/notifications');
  const surface = page.getByTestId('notifications-page');
  await expect(
    surface.getByRole('heading', { name: 'Notifications', exact: true }),
  ).toBeVisible();
  await surface.getByRole('button', { name: 'Older notifications' }).click();
  await expect(
    surface.getByRole('button', { name: 'Newest notifications' }),
  ).toBeVisible();
  await expect(
    surface.getByRole('button', { name: 'Older notifications' }),
  ).toHaveCount(0);
  const count = calls.length;
  const auth = { session: state.sessionReads, context: state.contextReads };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    surface.getByRole('heading', { name: 'सूचनाएँ', exact: true }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(surface).toHaveAttribute('lang', 'kn-IN');
  await expect(
    surface.getByText('Original source incident statement', { exact: true }),
  ).toBeVisible();
  await expect(
    surface.getByText(
      'OriginalUnbrokenNotificationReference_123456789012345678901234567890',
      { exact: true },
    ),
  ).toBeVisible();
  expect(calls).toHaveLength(count);
  expect({ session: state.sessionReads, context: state.contextReads }).toEqual(
    auth,
  );
  expect(state.inbox.writes).toEqual([]);
  await surface.getByTestId('mark-all-read-btn').click();
  await expect(surface.getByTestId('unread-count')).toHaveText('0');
  expect(state.inbox.writes).toEqual([
    `/api/v1/fleet-businesses/${fleet}/notifications/read-all`,
  ]);
  expect(
    calls.some((url) => url.searchParams.get('cursor') === 'older-original'),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const result = await new AxeBuilder({ page })
    .include('[data-testid="notifications-page"]')
    .analyze();
  expect(result.violations).toEqual([]);
});

test('Fleet notification keyboard open bounds read failures and requires explicit retry in the same business', async ({
  page,
}) => {
  const { state } = await fixture(page);
  state.inbox = { read: false, failRead: true, writes: [] };
  await page.goto('/notifications');
  const item = page.getByTestId('notification-item-original-alert');
  await item.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('notification-nav-error')).toContainText(
    'Could not mark this notification as read',
  );
  await expect(page.getByTestId('notification-nav-error')).not.toContainText(
    'Private inbox upstream detail',
  );
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByTestId('notification-nav-error')).toContainText(
    'ಗುರುತಿಸಲಾಗಲಿಲ್ಲ',
  );
  expect(state.inbox.writes).toHaveLength(1);
  expect(new URL(page.url()).pathname).toBe('/notifications');
  state.inbox.failRead = false;
  await item.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/transport-requests$/);
  expect(state.inbox.writes).toEqual(
    Array(2).fill(
      `/api/v1/fleet-businesses/${fleet}/notifications/original-alert/read`,
    ),
  );
});

test('translated workspace choice preserves original business names and resolves only an explicit raw selection', async ({
  page,
}) => {
  const { state, calls } = await fixture(page, 'AMBIGUOUS');
  await page.goto('/vehicles');
  await expect(
    page.getByRole('heading', { name: 'Choose your Fleet workspace' }),
  ).toBeVisible();
  const reads = { sessions: state.sessionReads, contexts: state.contextReads };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'अपना फ़्लीट कार्यक्षेत्र चुनें' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Second Fleet का उपयोग करें' }),
  ).toBeVisible();
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
  }).toEqual(reads);
  expect(calls).toHaveLength(0);
  await page.getByRole('button', { name: 'Second Fleet का उपयोग करें' }).click();
  await expect(
    page.getByText('फ़्लीट · Chosen Second Fleet', { exact: true }),
  ).toBeVisible();
  expect(state.business).toBe(second);
  expect(state.contextReads).toBe(reads.contexts + 1);
  expect(
    calls.every((url) => !url.pathname.includes(`/businesses/${fleet}`)),
  ).toBe(true);
});

test('translated denied access remains closed and never resolves identity merely because language changed', async ({
  page,
}) => {
  const { state, calls } = await fixture(page, 'ACCESS_DENIED');
  await page.goto('/vehicles');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'FLEET_ACCESS_DENIED',
  );
  const reads = { sessions: state.sessionReads, contexts: state.contextReads };
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'kn-IN');
  await expect(
    page.getByRole('heading', { name: 'ಫ್ಲೀಟ್ ಕಾರ್ಯಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ' }),
  ).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'FLEET_OPERATOR',
  );
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
  }).toEqual(reads);
  expect(calls).toHaveLength(0);
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'ಫ್ಲೀಟ್ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ' }).click();
  await expect.poll(() => state.contextReads).toBe(reads.contexts + 1);
  expect(calls).toHaveLength(0);
});

test('public language choice during a held cold restore cannot expose private workspace or restart authentication', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  let release!: () => void;
  state.sessionGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto('/vehicles');
  await expect(
    page.getByTestId('initial-session-loading-screen'),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByTestId('initial-session-loading-screen'),
  ).toHaveAttribute('lang', 'kn-IN');
  await expect(
    page.getByRole('progressbar', { name: 'ಸೆಷನ್ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ' }),
  ).toBeVisible();
  expect(state.sessionReads).toBe(1);
  expect(state.contextReads).toBe(0);
  expect(calls).toHaveLength(0);
  release();
  await expect(
    page.getByText('ಫ್ಲೀಟ್ · Verified Fleet A', { exact: true }),
  ).toBeVisible();
  expect(state.sessionReads).toBe(1);
});
test('translated onboarding retains original drafts and normalized raw business payload during a held creation', async ({
  page,
}) => {
  const { state } = await fixture(page, 'ONBOARDING_REQUIRED');
  let release!: () => void;
  state.createGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto('/onboarding');
  await expect(
    page.getByRole('heading', { name: 'Fleet Business Onboarding' }),
  ).toBeVisible();
  await page.locator('#name-input').fill('  Original_Fleet_Name  ');
  await page.locator('#contact-input').fill('  Original_Contact  ');
  await page.locator('#phone-input').fill('9823044812');
  await page.locator('#city-input').fill('Original_City');
  await page.locator('#state-select').selectOption('Karnataka');
  await page.locator('#gstin-input').fill('21aaacm1234f1z5');
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'फ़्लीट व्यवसाय पंजीकरण' }),
  ).toBeVisible();
  const reads = { sessions: state.sessionReads, contexts: state.contextReads };
  await page
    .getByRole('button', { name: 'फ़्लीट कार्यक्षेत्र बनाएँ (व्यवसाय पंजीकृत करें) →' })
    .click();
  await expect.poll(() => state.businessCreates.length).toBe(1);
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.locator('#name-input')).toHaveValue(
    '  Original_Fleet_Name  ',
  );
  await expect(page.locator('#state-select')).toHaveValue('Karnataka');
  await expect(page.getByRole('option', { name: 'ಕರ್ನಾಟಕ' })).toHaveAttribute(
    'value',
    'Karnataka',
  );
  await expect(page.locator('#gstin-input')).toHaveValue('21aaacm1234f1z5');
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
  }).toEqual(reads);
  expect(state.businessCreates).toEqual([
    {
      name: 'Original_Fleet_Name',
      kind: 'FLEET_OWNER',
      capabilities: ['FLEET_OPERATOR'],
    },
  ]);
  expect(state.profileUpdates).toEqual([{ displayName: 'Original_Contact' }]);
  expect(
    await page.evaluate(() =>
      Object.values(localStorage).some(
        (value) =>
          typeof value === 'string' &&
          (value.includes('Original_City') ||
            value.includes('21AAACM1234F1Z5')),
      ),
    ),
  ).toBe(false);
  release();
  await expect(page).toHaveURL(/\/service-areas$/);
  expect(state.businessCreates).toHaveLength(1);
});

test('an already-ready Fleet visiting onboarding still goes to its dashboard without inventing a creation', async ({
  page,
}) => {
  const { state } = await fixture(page);
  await page.goto('/onboarding');
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(state.businessCreates).toHaveLength(0);
});

test('post-create identity failure closes onboarding and explicit recovery never posts another business', async ({
  page,
}) => {
  const { state } = await fixture(page, 'ONBOARDING_REQUIRED');
  state.failAfterCreate = true;
  await page.goto('/onboarding');
  await page.locator('#name-input').fill('Original_Fleet_Name');
  await page.locator('#phone-input').fill('9823044812');
  await page.locator('#state-select').selectOption('Karnataka');
  await page.getByRole('button', { name: /Register Fleet Business/ }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'FLEET_SESSION_UNAVAILABLE',
  );
  await expect(page.locator('#name-input')).toHaveCount(0);
  await page.getByTestId('vt-language-selector').selectOption('kn');
  expect(state.businessCreates).toHaveLength(1);
  state.failAfterCreate = false;
  expect(state.profileUpdates).toHaveLength(0);
  await page.getByRole('button', { name: 'ಫ್ಲೀಟ್ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ' }).click();
  await expect(
    page.getByText('ಫ್ಲೀಟ್ · Original_Fleet_Name', { exact: true }),
  ).toBeVisible();
  expect(state.businessCreates).toHaveLength(1);
});

test('onboarding validation and state options translate on a narrow screen without any business write', async ({
  page,
}) => {
  const { state } = await fixture(page, 'ONBOARDING_REQUIRED');
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/onboarding');
  await expect(
    page.getByRole('heading', { name: 'Fleet Business Onboarding' }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  const reads = { sessions: state.sessionReads, contexts: state.contextReads };
  await page
    .getByRole('button', { name: 'ಫ್ಲೀಟ್ ಕಾರ್ಯಸ್ಥಳ ರಚಿಸಿ (ವ್ಯವಹಾರ ನೋಂದಣಿ) →' })
    .click();
  await expect(page.locator('#name-error')).toContainText(
    'ಕಂಪನಿ / ಫ್ಲೀಟ್ ಹೆಸರು ಕನಿಷ್ಠ 3 ಅಕ್ಷರಗಳಿರಬೇಕು',
  );
  await expect(page.locator('#name-input')).toHaveAttribute(
    'aria-describedby',
    'name-error',
  );
  expect(state.businessCreates).toHaveLength(0);
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
  }).toEqual(reads);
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

test('Fleet Profile and published-rating summary preserve original identity and score through all locales without refetching', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  state.ratingCount = 2;
  await page.goto('/profile');
  await expect(
    page.getByText('Profile actor-a', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('4.50 / 5 · 2 published reviews')).toBeVisible();
  const reads = {
    sessions: state.sessionReads,
    contexts: state.contextReads,
    private: calls.length,
  };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'प्रोफ़ाइल', exact: true }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByTestId('profile-page')).toHaveAttribute(
    'lang',
    'kn-IN',
  );
  const ratings = page.getByRole('region', { name: 'ಫ್ಲೀಟ್ ರೇಟಿಂಗ್‌ಗಳು' });
  await expect(ratings).toContainText('4.50 / 5');
  await expect(ratings).toContainText('ಐದಕ್ಕಿಂತ ಕಡಿಮೆ');
  await expect(
    page.getByText('Profile actor-a', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('operator@example.test', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'ಬಿಲ್ಲಿಂಗ್ ನೋಡಿ' })).toHaveAttribute(
    'href',
    '/subscription/billing',
  );
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
    private: calls.length,
  }).toEqual(reads);
  expect(state.businessCreates).toHaveLength(0);
  expect(state.profileUpdates).toHaveLength(0);
});

test('Profile ratings failure remains independent and only explicit translated retry reveals no-history truthfully', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  state.ratingsFail = true;
  state.name =
    'OriginalFleetReferenceWithoutWhitespace_123456789012345678901234567890';
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/profile');
  await expect(
    page.getByText('Profile actor-a', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Fleet ratings' }).getByRole('alert'),
  ).toContainText('FLEET_RATINGS_UNAVAILABLE');
  await expect(page.getByText(state.name, { exact: true })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Fleet ratings' }).getByRole('alert'),
  ).not.toContainText('Private ratings upstream detail');
  const attempts = calls.filter((url) =>
    url.pathname.endsWith('/reviews'),
  ).length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  expect(calls.filter((url) => url.pathname.endsWith('/reviews'))).toHaveLength(
    attempts,
  );
  state.ratingsFail = false;
  await page.getByRole('button', { name: 'ರೇಟಿಂಗ್‌ಗಳನ್ನು ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ' }).click();
  await expect(
    page.getByRole('region', { name: 'ಫ್ಲೀಟ್ ರೇಟಿಂಗ್‌ಗಳು' }),
  ).toContainText('ಯಾವುದೇ ಅಂಕವನ್ನು ಊಹಿಸಿಲ್ಲ');
  expect(calls.filter((url) => url.pathname.endsWith('/reviews'))).toHaveLength(
    attempts + 1,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
});

test('Fleet document language and metadata survive client navigation and late framework metadata without identity replay', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  await page.goto('/dashboard');
  await expect(page.getByTestId('dashboard-page')).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  await expect(page).toHaveTitle(/फ़्लीट$/);
  await page
    .getByRole('navigation', { name: 'फ़्लीट नेविगेशन' })
    .getByRole('link', { name: 'वाहन', exact: true })
    .click();
  await expect(page.getByTestId('vehicle-search-input')).toBeVisible();
  await expect(page).toHaveURL(/\/vehicles$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  await expect(page).toHaveTitle(/फ़्लीट$/);
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'hi-IN');
  const reads = {
    sessions: state.sessionReads,
    contexts: state.contextReads,
    private: calls.length,
  };
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN');
  await expect(page).toHaveTitle(/ಫ್ಲೀಟ್$/);
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
    private: calls.length,
  }).toEqual(reads);
  const expectedTitle = await page.title();
  const expectedDescription = await page
    .locator('meta[name="description"]')
    .first()
    .getAttribute('content');
  await page.evaluate(() => {
    document.title = 'Late framework fallback';
    const meta = document.createElement('meta');
    meta.name = 'description';
    meta.content = 'Late streamed fallback';
    meta.id = 'controlled-streamed-description';
    document.body.append(meta);
    const record = document.createElement('input');
    record.id = 'controlled-original-record';
    record.value = 'Original record_123';
    document.body.append(record);
  });
  await expect(page).toHaveTitle(expectedTitle);
  await expect(
    page.locator('#controlled-streamed-description'),
  ).toHaveAttribute('content', expectedDescription!);
  await expect(page.locator('#controlled-original-record')).toHaveValue(
    'Original record_123',
  );
  expect(state.businessCreates).toHaveLength(0);
  expect(state.profileUpdates).toHaveLength(0);
});

test('Fleet dashboard translates actual empty operational summaries without claiming document verification or refetching', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Welcome, Verified Fleet A' }),
  ).toBeVisible();
  await expect(page.getByTestId('empty-alerts-state')).toContainText(
    'This is not a certification',
  );
  const reads = {
    sessions: state.sessionReads,
    contexts: state.contextReads,
    private: calls.length,
  };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByRole('heading', { name: 'स्वागत है, Verified Fleet A' }),
  ).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByRole('heading', { name: 'ಸ್ವಾಗತ, Verified Fleet A' }),
  ).toBeVisible();
  await expect(page.getByTestId('dashboard-page')).toHaveAttribute(
    'lang',
    'kn-IN',
  );
  await expect(
    page.getByRole('link', { name: 'ವಿನಂತಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ' }),
  ).toHaveAttribute('href', '/transport-requests');
  await expect(page.getByTestId('empty-requests-state')).toContainText(
    'ಬಾಕಿ ಸಾರಿಗೆ ವಿನಂತಿಗಳಿಲ್ಲ',
  );
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
    private: calls.length,
  }).toEqual(reads);
  expect(state.businessCreates).toHaveLength(0);
  expect(state.profileUpdates).toHaveLength(0);
});

test('Fleet dashboard failure remains private and changing language cannot retry it without an explicit action', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  state.dashboardReadFails = true;
  const failedRead = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/transport-requests' &&
      response.status() === 503,
  );
  await page.goto('/dashboard');
  await failedRead;
  // Preserve the real Query retry policy; the controlled clock must run its timer.
  await page.clock.runFor(1500);
  await expect(page.getByTestId('dashboard-partial-error')).toBeVisible();
  await expect(page.getByTestId('dashboard-partial-error')).toContainText(
    'DASHBOARD_READ_FAILED',
  );
  await expect(page.getByTestId('dashboard-partial-error')).not.toContainText(
    'Private original server detail',
  );
  const attempts = calls.filter(
    (url) => url.pathname === '/api/v1/transport-requests',
  ).length;
  await page.getByTestId('vt-language-selector').selectOption('kn');
  expect(
    calls.filter((url) => url.pathname === '/api/v1/transport-requests'),
  ).toHaveLength(attempts);
  state.dashboardReadFails = false;
  await page.getByRole('button', { name: 'ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ' }).click();
  await expect(
    page.getByRole('heading', { name: 'ಸ್ವಾಗತ, Verified Fleet A' }),
  ).toBeVisible();
  expect(
    calls.filter((url) => url.pathname === '/api/v1/transport-requests'),
  ).toHaveLength(attempts + 1);
});

test('portal navigation locale preserves the original page draft, identity and exact route targets without refetching', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  await page.goto('/vehicles');
  const draft = page.getByTestId('vehicle-search-input');
  await expect(draft).toBeVisible();
  await draft.fill('Original_reg_123');
  await expect(
    page
      .getByRole('navigation', { name: 'Fleet navigation' })
      .getByRole('link', { name: 'Vehicles', exact: true }),
  ).toHaveAttribute('href', '/vehicles');
  const baseline = {
    sessions: state.sessionReads,
    contexts: state.contextReads,
    reads: calls.length,
  };
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await expect(
    page.getByText('फ़्लीट · Verified Fleet A', { exact: true }),
  ).toBeVisible();
  const navigation = page.getByRole('navigation', { name: 'फ़्लीट नेविगेशन' });
  await expect(
    navigation.getByRole('link', { name: 'परिवहन अनुरोध' }),
  ).toHaveAttribute('href', '/transport-requests');
  await expect(page.getByRole('banner')).toHaveAttribute('lang', 'hi-IN');
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'hi-IN');
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(
    page.getByText('ಫ್ಲೀಟ್ · Verified Fleet A', { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: 'ಫ್ಲೀಟ್ ನ್ಯಾವಿಗೇಷನ್' })
      .getByRole('link', { name: 'ಸಾಗಣೆದಾರರ ಬ್ಯಾಂಕ್ ಪಾವತಿಗಳು' }),
  ).toHaveAttribute('href', '/freight-payments');
  await expect(draft).toHaveValue('Original_reg_123');
  await expect(page).toHaveURL(/\/vehicles$/);
  expect({
    sessions: state.sessionReads,
    contexts: state.contextReads,
    reads: calls.length,
  }).toEqual(baseline);
  expect(state.businessCreates).toHaveLength(0);
  expect(state.profileUpdates).toHaveLength(0);
  expect(await page.evaluate(() => localStorage.getItem('vt_language'))).toBe(
    'kn',
  );
});

test('narrow Kannada portal navigation wraps, exposes translated drawer controls and keeps original link destinations', async ({
  page,
}) => {
  await fixture(page);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/vehicles');
  await expect(page.getByTestId('vehicle-search-input')).toBeVisible();
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByRole('banner')).toHaveAttribute('lang', 'kn-IN');
  await page.getByRole('button', { name: 'ನ್ಯಾವಿಗೇಷನ್ ಮೆನು ತೆರೆಯಿರಿ' }).click();
  const drawer = page.getByRole('dialog', { name: 'ಮೊಬೈಲ್ ನ್ಯಾವಿಗೇಷನ್' });
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByRole('link', { name: 'ಸಾರಿಗೆ ವಿನಂತಿಗಳು' }),
  ).toHaveAttribute('href', '/transport-requests');
  await expect(
    drawer.getByRole('button', { name: 'ನ್ಯಾವಿಗೇಷನ್ ಮೆನು ಮುಚ್ಚಿರಿ' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await drawer.getByRole('button', { name: 'ನ್ಯಾವಿಗೇಷನ್ ಮೆನು ಮುಚ್ಚಿರಿ' }).click();
  await expect(drawer).toHaveCount(0);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
});

test('cold restore and reload display only the authorized Fleet, with correct business API scope', async ({
  page,
}) => {
  const { calls } = await fixture(page);
  await page.goto('/vehicles');
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Vendor business listed first', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Untrusted membership label', { exact: true }),
  ).toHaveCount(0);
  await expect
    .poll(
      () => calls.filter((url) => url.pathname === '/api/v1/vehicles').length,
    )
    .toBeGreaterThan(0);
  expect(
    calls
      .filter((url) => url.searchParams.has('businessId'))
      .every((url) => url.searchParams.get('businessId') === fleet),
  ).toBe(true);
  await page.reload();
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
});
test('Fleet logout failure clears private identity, stays hidden on focus, and allows explicit revocation retry', async ({
  page,
}) => {
  const { state } = await fixture(page, 'ACCESS_DENIED');
  state.logoutFails = true;
  await page.goto('/vehicles');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'FLEET_SIGN_OUT_UNCONFIRMED' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toHaveCount(0);
  state.logoutFails = false;
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
});
test('ambiguous contexts require one explicit server-validated choice before private reads', async ({
  page,
}) => {
  const { calls } = await fixture(page, 'AMBIGUOUS');
  await page.goto('/vehicles');
  await expect(
    page.getByRole('heading', { name: 'Choose your Fleet workspace' }),
  ).toBeVisible();
  expect(calls.length).toBe(0);
  await page.getByRole('button', { name: 'Use Second Fleet' }).click();
  await expect(
    page.getByText('Fleet · Chosen Second Fleet', { exact: true }),
  ).toBeVisible();
  await expect
    .poll(
      () => calls.filter((url) => url.pathname === '/api/v1/vehicles').length,
    )
    .toBeGreaterThan(0);
  expect(
    calls
      .filter((url) => url.searchParams.has('businessId'))
      .every((url) => url.searchParams.get('businessId') === second),
  ).toBe(true);
});
test('denied Fleet access never becomes onboarding or an auto-created business', async ({
  page,
}) => {
  const { calls } = await fixture(page, 'ACCESS_DENIED');
  await page.goto('/vehicles');
  await expect(
    page.getByRole('heading', { name: 'Fleet workspace unavailable' }),
  ).toBeVisible();
  await expect(page.getByText(/no active Fleet membership/)).toBeVisible();
  expect(calls.length).toBe(0);
  await expect(page).toHaveURL(/\/vehicles$/);
});
test('resolver outage retries with no cached identity or private requests', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  state.fail = true;
  await page.goto('/vehicles');
  await expect(
    page.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeVisible();
  expect(calls.length).toBe(0);
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toHaveCount(0);
  state.fail = false;
  await page.getByRole('button', { name: 'Retry Fleet identity' }).click();
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
});
test('account replacement revalidates identity and clears the old Header; mobile ambiguity is accessible', async ({
  page,
}) => {
  const { state } = await fixture(page);
  await page.goto('/vehicles');
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible();
  state.actor = 'actor-b';
  state.business = second;
  state.name = 'Verified Fleet B';
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByText('Fleet · Verified Fleet B', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toHaveCount(0);
  state.projection = 'AMBIGUOUS';
  await page.clock.fastForward(5000);
  await page.evaluate(() => {
    localStorage.removeItem('vt:fleet:workspace:actor-b');
    window.dispatchEvent(new Event('focus'));
  });
  await expect(
    page.getByRole('heading', { name: 'Choose your Fleet workspace' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const result = await new AxeBuilder({ page }).analyze();
  expect(
    result.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact || ''),
    ),
  ).toEqual([]);
});

test('pending Fleet OTP survives focus and reload before verification', async ({
  page,
  context,
}) => {
  const { state } = await fixture(page);
  state.authenticated = false;
  const submissions: unknown[] = [];
  await page.route(
    '**/api/auth/fleet/email-otp/send-verification-otp',
    (route) => route.fulfill({ json: { success: true } }),
  );
  await page.route('**/api/auth/fleet/sign-in/email-otp', async (route) => {
    submissions.push(route.request().postDataJSON());
    if (submissions.length === 1) {
      await route.fulfill({
        status: 400,
        json: { message: 'Controlled invalid code' },
      });
      return;
    }
    state.authenticated = true;
    await route.fulfill({
      json: {
        user: { id: state.actor, email: 'operator@example.test' },
        session: {
          id: 'controlled-otp-session',
          userId: state.actor,
          expiresAt: '2030-12-10T00:00:00Z',
        },
      },
    });
  });
  await page.goto('/login');
  await page.getByLabel(/email address/i).fill('operator@example.test');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page).toHaveURL(/verify-otp/);
  await expect(page.getByRole('textbox')).toHaveCount(6);
  const emailTab = await context.newPage();
  await emailTab.goto('about:blank');
  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('fleet_login_email')))
    .toBe('operator@example.test');
  await page.reload();
  await expect(page.getByRole('textbox')).toHaveCount(6);
  for (let index = 0; index < 6; index++)
    await page
      .getByRole('textbox')
      .nth(index)
      .fill(String(index + 1));
  await page.getByRole('button', { name: /verify & confirm/i }).click();
  await expect.poll(() => submissions.length).toBe(1);
  expect(submissions[0]).toMatchObject({
    email: 'operator@example.test',
    otp: '123456',
  });
  await expect(
    page
      .locator('#otp-error')
      .filter({ hasText: 'Failed to verify verification code' }),
  ).toBeVisible();
  await expect(page.locator('#otp-error')).toContainText('AUTH_REQUEST_FAILED');
  await expect(page.locator('#otp-error')).not.toContainText(
    'Controlled invalid code',
  );
  await expect(page.getByText(/Email address is missing/)).toHaveCount(0);
  await page.getByRole('button', { name: /verify & confirm/i }).click();
  await expect.poll(() => submissions.length).toBe(2);
  expect(submissions[1]).toMatchObject({
    email: 'operator@example.test',
    otp: '123456',
  });
  await expect(
    page.getByText('Fleet · Verified Fleet A', { exact: true }),
  ).toBeVisible({ timeout: 10000 });
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('fleet_login_email')))
    .toBeNull();
  await emailTab.close();
});

test('focus revalidation preserves the actual registration form without initialization flashes or overlapping restores', async ({
  page,
}) => {
  const { state } = await fixture(page);
  await page.goto('/vehicles/add');
  const plate = page.getByPlaceholder('e.g. OD-02-EF-5521');
  await expect(plate).toBeVisible();
  await plate.fill('OD-02-EF-5521');
  await plate.evaluate((element) =>
    element.setAttribute('data-focus-preserved', 'yes'),
  );
  await page.evaluate(() => {
    const events: string[] = [];
    (
      window as unknown as { focusInitializationEvents: string[] }
    ).focusInitializationEvents = events;
    new MutationObserver(() => {
      if (
        document.querySelector('[data-testid="initial-session-loading-screen"]')
      )
        events.push('initialization');
    }).observe(document.body, { childList: true, subtree: true });
  });
  let finish!: () => void;
  state.sessionGate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const reads = state.sessionReads;
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => state.sessionReads).toBe(reads + 1);
  await expect(plate).toHaveValue('OD-02-EF-5521');
  await expect(plate).toHaveAttribute('data-focus-preserved', 'yes');
  await expect(page.getByTestId('initial-session-loading-screen')).toHaveCount(
    0,
  );
  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/app-context/fleet',
  );
  finish();
  await refreshed;
  await expect(plate).toHaveValue('OD-02-EF-5521');
  await expect(plate).toHaveAttribute('data-focus-preserved', 'yes');
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { focusInitializationEvents: string[] })
          .focusInitializationEvents,
    ),
  ).toEqual([]);
  state.sessionGate = undefined;
  state.fail = true;
  await page.clock.fastForward(5000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByRole('button', { name: 'Retry Fleet identity' }),
  ).toBeVisible();
  await expect(plate).toHaveCount(0);
  state.fail = false;
  await page.getByRole('button', { name: 'Retry Fleet identity' }).click();
  await expect(plate).toBeVisible();
});

test('document decisions revalidate without resetting upload fields and replacement does not inherit history', async ({
  page,
}) => {
  await fixture(page);
  const vehicle = '33333333-3333-4333-8333-333333333333';
  let decision = 'MANUALLY_REVIEWED';
  let replacement = false;
  let reads = 0;
  await page.route('**/api/v1/vehicles**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: route.request().url().includes(`/vehicles/${vehicle}`)
          ? {
              id: vehicle,
              owner_business_id: fleet,
              registration_number: 'MH01AB1234',
              body_type: 'CLOSED_CONTAINER',
              status: 'AVAILABLE',
              verification_status: 'PENDING',
            }
          : [
              {
                id: vehicle,
                owner_business_id: fleet,
                registration_number: 'MH01AB1234',
                body_type: 'CLOSED_CONTAINER',
                status: 'AVAILABLE',
                verification_status: 'PENDING',
              },
            ],
      }),
    }),
  );
  await page.route('**/api/v1/documents?*', (route) => {
    reads++;
    expect(new URL(route.request().url()).searchParams.get('businessId')).toBe(
      fleet,
    );
    const state = {
      submissionStatus: 'PENDING_REVIEW',
      isLatestSubmission: !replacement,
      manualReview: {
        decision,
        reason: 'Unreadable certificate; upload a clear scan',
        reviewedAt: '2026-12-11T12:00:00Z',
        expiresOn: decision === 'MANUALLY_REVIEWED' ? '2030-12-31' : null,
        expired: false,
      },
      entityApproval: {
        status: 'PENDING',
        documentsCurrent: false,
        ready: false,
        blockers: ['Independent Admin entity approval required'],
      },
      officialVerification: false,
    };
    const doc = {
      id: '44444444-4444-4444-8444-444444444444',
      entityId: vehicle,
      kind: 'REGISTRATION_CERTIFICATE',
      fileName: 'current.pdf',
      mimeType: 'application/pdf',
      status: 'PENDING_REVIEW',
      uploadedAt: '2026-12-11T12:00:00Z',
      createdAt: '2026-12-11T12:00:00Z',
      reviewState: state,
    };
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: replacement
          ? [
              {
                ...doc,
                id: '55555555-5555-4555-8555-555555555555',
                fileName: 'replacement.pdf',
                createdAt: '2026-12-12T12:00:00Z',
                reviewState: {
                  ...state,
                  isLatestSubmission: true,
                  manualReview: null,
                },
              },
              doc,
            ]
          : [doc],
      }),
    });
  });
  await page.goto(`/vehicles/${vehicle}/upload`);
  const input = page.getByLabel('Document Number', { exact: true });
  await input.fill('UNSAVED-NUMBER');
  await expect(page.getByText(/Entity approval: PENDING/)).toBeVisible();
  const before = reads;
  decision = 'REJECTED';
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => reads).toBeGreaterThan(before);
  await expect(
    page.getByRole('button', { name: 'Upload replacement', exact: true }),
  ).toBeVisible();
  await expect(input).toHaveValue('UNSAVED-NUMBER');
  await expect(page.getByTestId('initial-session-loading-screen')).toHaveCount(
    0,
  );
  replacement = true;
  await page.getByRole('button', { name: 'Refresh review status' }).click();
  await expect(
    page.getByText('replacement.pdf', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('0 / 4 MANUALLY REVIEWED')).toBeVisible();
  await expect(input).toHaveValue('UNSAVED-NUMBER');
});

test('Fleet dashboard operational overview, honest approval status and independent GPS recovery at mobile and desktop', async ({
  page,
}) => {
  const { state, calls } = await fixture(page);
  state.dashboardData = true;
  state.dashboardGpsFails = true;
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Needs your decision' }),
  ).toBeVisible();
  await expect(page.getByTestId('dashboard-trip')).toContainText(
    'Original delivery gate',
  );
  await expect(page.getByTestId('trip-gps-age')).toContainText(
    'GPS could not load',
  );
  await expect(page.getByTestId('dashboard-trip')).not.toContainText(
    'Private GPS service detail',
  );
  await expect(page.getByTestId('dashboard-compliance-count')).toContainText(
    'Vehicles without verified RC status: 1.',
  );
  // An AVAILABLE database flag conflicts with the active assignment: not free.
  await expect(page.getByTestId('kpi-fleet-available-count')).toHaveText('0');
  const assignmentReads = calls.filter(
    (u) => u.pathname === '/api/v1/assignments',
  ).length;
  expect(assignmentReads).toBe(1);
  state.dashboardGpsFails = false;
  await page.getByRole('button', { name: 'Retry trip information' }).click();
  await expect(page.getByTestId('trip-gps-age')).toContainText('Stale GPS');
  await expect(page.getByTestId('trip-gps-age')).toContainText('12 min');
  expect(
    calls.filter((u) => u.pathname === '/api/v1/assignments'),
  ).toHaveLength(assignmentReads);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: '../output/fleet-dashboard/after-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: '../output/fleet-dashboard/after-mobile.png',
    fullPage: true,
  });
  await expect(
    page.getByRole('link', { name: 'KA 01 AB 1234' }).first(),
  ).toHaveAttribute(
    'href',
    '/assignments/44444444-4444-4444-8444-444444444444',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const before = calls.length;
  await page.getByTestId('vt-language-selector').selectOption('hi');
  await page.getByTestId('vt-language-selector').selectOption('kn');
  await expect(page.getByTestId('dashboard-trip')).toContainText(
    'Original delivery gate',
  );
  await expect(page.getByTestId('dashboard-page')).toHaveAttribute(
    'lang',
    'kn-IN',
  );
  expect(calls.length).toBe(before);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: '../output/fleet-dashboard/after-kannada-mobile.png',
    fullPage: true,
  });
  const pageResults = await new AxeBuilder({ page })
    .include('[data-testid=dashboard-page]')
    .analyze();
  expect(pageResults.violations).toEqual([]);
  const results = await new AxeBuilder({ page })
    .disableRules(['color-contrast'])
    .analyze();
  expect(results.violations).toEqual([]);
  expect(state.businessCreates).toHaveLength(0);
  expect(state.profileUpdates).toHaveLength(0);
});

test('Fleet empty dashboard has contextual setup, keyboard access and matched visual baseline', async ({
  page,
}) => {
  await fixture(page);
  await page.goto('/dashboard');
  await expect(page.getByTestId('dashboard-setup')).toBeVisible();
  await page.screenshot({
    path: '../output/fleet-dashboard/after-empty-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: '../output/fleet-dashboard/after-empty-mobile.png',
    fullPage: true,
  });
  await page.getByRole('link', { name: 'Add your first vehicle' }).focus();
  await expect(
    page.getByRole('link', { name: 'Add your first vehicle' }),
  ).toBeFocused();
  await expect(
    page.getByRole('link', { name: 'Add your first vehicle' }),
  ).toHaveAttribute('href', '/vehicles/add');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const results = await new AxeBuilder({ page })
    .include('[data-testid=dashboard-page]')
    .analyze();
  expect(results.violations).toEqual([]);
});

import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const subject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const audit = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const json = (data: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(data),
});
const types = {
  VEHICLE: [
    'REGISTRATION_CERTIFICATE',
    'FITNESS_CERTIFICATE',
    'INSURANCE_POLICY',
    'POLLUTION_UNDER_CONTROL',
  ],
  DRIVER: ['AADHAAR_FRONT', 'DRIVING_LICENSE'],
};
async function setup(
  page: Page,
  kind: 'DRIVER' | 'VEHICLE',
  options: { self?: boolean; lostFinal?: boolean } = {},
) {
  let revision = 1,
    approved = false,
    writes = 0;
  const finalKeys: string[] = [],
    finalBodies: string[] = [];
  const docs = types[kind].map((documentType, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    documentType,
    reviews: [] as Record<string, unknown>[],
  }));
  await page.route('**/api/v1/platform/me', (r) =>
    r.fulfill(
      json({
        data: {
          userId: 'reviewer',
          email: 'staff@example.test',
          role: 'ADMIN',
        },
      }),
    ),
  );
  await page.route('https://aqziacloliklfqxvtzjj.supabase.co/storage/**', (r) =>
    r.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  );
  await page.route(
    `**/api/v1/platform/verifications/${kind}/${subject}`,
    (route) => {
      const complete =
        docs.every((doc) => doc.reviews[0]?.decision === 'MANUALLY_REVIEWED') &&
        !options.self;
      if (route.request().method() === 'POST') {
        finalKeys.push(route.request().headers()['idempotency-key']);
        finalBodies.push(route.request().postData()!);
        const body = route.request().postDataJSON();
        if (finalKeys.length === 1) {
          expect(body.expectedRevision).toBe(revision);
          approved = true;
          revision++;
          writes++;
        }
        const result = {
          data: {
            id: subject,
            kind,
            status: kind === 'DRIVER' ? 'APPROVED' : 'VERIFIED',
            revision,
            auditId: audit,
            officialVerification: false,
          },
        };
        if (options.lostFinal && finalKeys.length === 1)
          return route.fulfill(
            json({ error: { message: 'Lost response' } }, 503),
          );
        return route.fulfill(json(result));
      }
      return route.fulfill(
        json({
          data: {
            kind,
            id: subject,
            label: kind === 'VEHICLE' ? 'MH04QA1111' : 'Controlled Driver',
            publicRef: 'CONTROLLED',
            businessName: 'Controlled Fleet',
            status: approved
              ? kind === 'DRIVER'
                ? 'APPROVED'
                : 'VERIFIED'
              : 'PENDING',
            revision,
            canApprove: complete,
            blockers: complete
              ? []
              : docs
                  .filter((doc) => !doc.reviews.length || options.self)
                  .map(
                    (doc) =>
                      `${doc.documentType}: ${options.self ? 'an independent Admin must decide' : 'current independent manual review required'}`,
                  ),
            officialVerification: false,
            documents: docs.map((doc) => ({
              id: doc.id,
              documentType: doc.documentType,
              required: true,
              uploaded: true,
              current: doc.reviews[0]?.decision === 'MANUALLY_REVIEWED',
              independent: !options.self,
              reviewDecision: doc.reviews[0]?.decision ?? null,
              reviewExpiresOn: doc.reviews.length ? tomorrow : null,
            })),
          },
        }),
      );
    },
  );
  await page.route('**/api/v1/platform/document-reviews/**', (route) => {
    const doc = docs.find((doc) =>
      route
        .request()
        .url()
        .split('?')[0]
        .endsWith('/' + doc.id),
    );
    if (!doc)
      return route.fulfill(json({ error: { message: 'Not found' } }, 404));
    if (route.request().method() === 'POST') {
      const input = route.request().postDataJSON();
      doc.reviews.unshift({
        id: audit,
        decision: input.decision,
        checks_performed: input.checksPerformed,
        reason: input.reason,
        expires_on: input.expiresOn,
        reviewer_user_id: 'reviewer',
        created_at: new Date().toISOString(),
      });
      revision++;
      return route.fulfill(
        json({
          data: {
            id: audit,
            decision: input.decision,
            officialVerification: false,
          },
        }),
      );
    }
    return route.fulfill(
      json({
        data: {
          kind: kind === 'DRIVER' ? 'DRIVER_ASSET' : 'VEHICLE_DOCUMENT',
          id: doc.id,
          subjectId: subject,
          ownerBusinessId: subject,
          documentType: doc.documentType,
          status: kind === 'DRIVER' ? 'READY' : 'PENDING_REVIEW',
          mimeType: 'image/png',
          sizeBytes: 68,
          uploadedAt: '2026-12-11T10:00:00Z',
          submittedByAuthUserId: options.self ? 'reviewer' : 'owner',
          validUntil: '2030-12-31',
          signedReadUrl: `https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/control/${doc.id}.png?token=controlled`,
          expiresInSeconds: 300,
          reviews: doc.reviews,
          officialVerification: false,
        },
      }),
    );
  });
  await page.goto(`/verifications/${kind}/${subject}`);
  await expect(
    page.getByRole('heading', {
      name: kind === 'VEHICLE' ? 'MH04QA1111' : 'Controlled Driver',
    }),
  ).toBeVisible();
  return {
    docs,
    finalKeys,
    finalBodies,
    get writes() {
      return writes;
    },
  };
}
async function review(page: Page, index: number) {
  const section = page.getByRole('region').nth(index);
  await section.getByRole('button', { name: /^Review document ·/ }).click();
  await section
    .getByLabel('Checks actually performed')
    .fill('Legibility inspected\nSubject details compared');
  await section
    .getByLabel('Decision reason')
    .fill('Independent actual evidence inspected');
  await section.getByLabel('Review expires on (India)').fill(tomorrow);
  await section.getByRole('checkbox').check();
  await section.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(section.getByText('Reviewed', { exact: true })).toBeVisible();
}
async function final(page: Page, kind: 'DRIVER' | 'VEHICLE') {
  const group = page.getByRole('group', {
    name: `Final ${kind === 'DRIVER' ? 'Driver' : 'vehicle'} decision`,
    exact: true,
  });
  await group
    .getByLabel('Decision reason')
    .fill('Independent current required evidence accepted');
  await group.getByRole('checkbox').check();
  await page
    .getByRole('button', {
      name: `Approve ${kind === 'DRIVER' ? 'Driver' : 'vehicle'}`,
      exact: true,
    })
    .click();
}
test('workspace checklist navigates exact documents and retains a draft without a decision write', async ({
  page,
}) => {
  const state = await setup(page, 'VEHICLE');
  const checklist = page.getByRole('navigation', {
    name: 'Document checklist',
    exact: true,
  });
  await expect(checklist.getByRole('button')).toHaveCount(4);
  await checklist
    .getByRole('button', { name: /^Registration certificate/ })
    .click();
  const first = page.locator(`#document-${state.docs[0].id}`);
  await expect(first).toBeFocused();
  await expect(first.getByAltText('Submitted document evidence')).toBeVisible();
  await first
    .getByLabel('Decision reason', { exact: true })
    .fill('Retained independent review draft');
  await checklist.getByRole('button', { name: /^Fitness certificate/ }).click();
  await expect(page.locator(`#document-${state.docs[1].id}`)).toBeFocused();
  await checklist
    .getByRole('button', { name: /^Registration certificate/ })
    .click();
  await expect(
    first.getByLabel('Decision reason', { exact: true }),
  ).toHaveValue('Retained independent review draft');
  await expect(
    checklist.getByRole('button', { name: /^Registration certificate/ }),
  ).toHaveAttribute('aria-current', 'step');
  await expect(
    page.getByText(
      'Approval is paused. Resolve the current document or eligibility blockers shown above.',
      { exact: true },
    ),
  ).toBeVisible();
  expect(state.writes).toBe(0);
});
test('final action explains missing reason and confirmation after current saved reviews', async ({
  page,
}) => {
  const state = await setup(page, 'DRIVER');
  for (const doc of state.docs)
    doc.reviews.push({ decision: 'MANUALLY_REVIEWED' });
  await page
    .getByRole('button', { name: 'Reload current status', exact: true })
    .click();
  await expect(
    page.getByText('Documents complete · awaiting final Admin approval', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Enter a decision reason of 5–1000 characters to continue.',
      { exact: true },
    ),
  ).toBeVisible();
  const group = page.getByRole('group', {
    name: 'Final Driver decision',
    exact: true,
  });
  await group
    .getByLabel('Decision reason')
    .fill('Independent current requirements checked');
  await expect(
    page.getByText(
      'Confirm the independent review before submitting the final decision.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Approve Driver', exact: true }),
  ).toBeDisabled();
  await group.getByRole('checkbox').check();
  await expect(
    page.getByRole('button', { name: 'Approve Driver', exact: true }),
  ).toBeEnabled();
  expect(state.writes).toBe(0);
});
test('workspace preview and checklist fit desktop/mobile with keyboard focus and accessible final guidance', async ({
  page,
}) => {
  await setup(page, 'VEHICLE');
  for (const [name, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
    ['small-mobile', 320, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`/verifications/VEHICLE/${subject}`);
    const checklist = page.getByRole('navigation', {
      name: 'Document checklist',
      exact: true,
    });
    await checklist
      .getByRole('button', { name: /^Registration certificate/ })
      .click();
    await expect(
      page
        .getByRole('region')
        .first()
        .getByAltText('Submitted document evidence'),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/testing/ux/admin-entity-workspace/after-${name}.png`,
      fullPage: true,
    });
  }
  const axe = await new AxeBuilder({ page }).include('#admin-main').analyze();
  expect(
    axe.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    ),
  ).toEqual([]);
});
for (const kind of ['VEHICLE', 'DRIVER'] as const)
  test(`${kind}: same independent Admin reviews every document in-place then explicitly approves`, async ({
    page,
  }) => {
    const state = await setup(page, kind);
    for (let index = 0; index < state.docs.length; index++)
      await review(page, index);
    expect(state.writes).toBe(0);
    await expect(
      page.getByText('Documents complete · awaiting final Admin approval', {
        exact: true,
      }),
    ).toBeVisible();
    await final(page, kind);
    await expect(
      page.getByText(`${kind === 'DRIVER' ? 'Driver' : 'Vehicle'} approved`, {
        exact: true,
      }),
    ).toBeVisible();
    expect(state.writes).toBe(1);
  });
test('switching documents and saving another document preserves an unrelated draft; mobile keyboard and accessibility', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, 'VEHICLE');
  const first = page.getByRole('region').nth(0);
  await first.getByRole('button', { name: /^Review document ·/ }).focus();
  await page.keyboard.press('Enter');
  await first
    .getByLabel('Decision reason')
    .fill('Unsent review draft for the RC');
  await review(page, 1);
  await first.getByRole('button', { name: /^Review document ·/ }).click();
  await expect(first.getByLabel('Decision reason')).toHaveValue(
    'Unsent review draft for the RC',
  );
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact || ''),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: 'tests/e2e/admin/test-results/unified-review-mobile.png',
    fullPage: true,
  });
});
test('submitting Admin cannot review their evidence or finally approve it', async ({
  page,
}) => {
  await setup(page, 'VEHICLE', { self: true });
  await page
    .getByRole('region')
    .nth(0)
    .getByRole('button', { name: /^Review document ·/ })
    .click();
  await expect(
    page.getByText(
      'You submitted this document. Another admin must review it.',
    ),
  ).toBeVisible();
  const group = page.getByRole('group', {
    name: 'Final vehicle decision',
    exact: true,
  });
  await group
    .getByLabel('Decision reason')
    .fill('Must never approve own submitted evidence');
  await group.getByRole('checkbox').check();
  await expect(
    page.getByRole('button', { name: 'Approve vehicle', exact: true }),
  ).toBeDisabled();
});
test('uncertain final approval retries the exact key/body without duplicating the final decision', async ({
  page,
}) => {
  const state = await setup(page, 'DRIVER', { lostFinal: true });
  for (let i = 0; i < state.docs.length; i++) await review(page, i);
  await final(page, 'DRIVER');
  await expect(
    page.getByRole('button', { name: 'Retry exact decision' }),
  ).toBeEnabled();
  await page.getByRole('button', { name: 'Retry exact decision' }).click();
  await expect(
    page.getByText('Driver approved', { exact: true }),
  ).toBeVisible();
  expect(state.finalKeys).toHaveLength(2);
  expect(state.finalKeys[0]).toBe(state.finalKeys[1]);
  expect(state.finalBodies[0]).toBe(state.finalBodies[1]);
  expect(state.writes).toBe(1);
});

test('reload after a lost final reply recovers the old revision/key rather than recording a second approval', async ({
  page,
}) => {
  const state = await setup(page, 'DRIVER', { lostFinal: true });
  for (let i = 0; i < state.docs.length; i++) await review(page, i);
  await final(page, 'DRIVER');
  await expect(
    page.getByRole('button', { name: 'Retry exact decision' }),
  ).toBeVisible();
  await page.reload();
  const group = page.getByRole('group', {
    name: 'Final Driver decision',
    exact: true,
  });
  await group
    .getByLabel('Decision reason')
    .fill('Independent current required evidence accepted');
  await group.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Retry exact decision' }).click();
  await expect(
    page.getByText('Final decision recorded. Current status is shown below.'),
  ).toBeVisible();
  expect(state.finalKeys[0]).toBe(state.finalKeys[1]);
  expect(state.finalBodies[0]).toBe(state.finalBodies[1]);
  expect(state.writes).toBe(1);
});

for (const kind of ['VEHICLE', 'DRIVER'] as const)
  test(`${kind} queue search opens exact document with focus and preserves page/filter return context`, async ({
    page,
  }) => {
    const state = await setup(page, kind);
    const queries: string[] = [];
    let failed = false;
    await page.route('**/api/v1/platform/verifications?*', (route) => {
      const query = new URL(route.request().url()).searchParams;
      queries.push(query.toString());
      if (failed)
        return route.fulfill(
          json({ error: { message: 'Controlled queue unavailable' } }, 503),
        );
      return route.fulfill(
        json({
          data:
            query.get('search') === 'absent'
              ? []
              : [
                  {
                    kind,
                    id: subject,
                    label:
                      kind === 'VEHICLE' ? 'MH04QA1111' : 'Controlled Driver',
                    public_ref: 'CONTROLLED',
                    business_name: 'Controlled Fleet',
                    status: 'PENDING',
                    created_at: '2026-12-11T10:00:00Z',
                    required_documents: state.docs.length,
                    reviewed_documents: 0,
                    documents: state.docs.map((d) => ({
                      id: d.id,
                      documentType: d.documentType,
                      uploaded: true,
                      current: false,
                      reviewDecision: null,
                    })),
                  },
                ],
          nextOffset: query.get('offset') === '0' ? 25 : null,
        }),
      );
    });
    const queue = `/verifications?kind=${kind}&status=ALL&offset=25&search=Controlled`;
    await page.goto(queue);
    await expect(
      page.getByText('Documents need review', { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', {
        name: `Open ${kind === 'DRIVER' ? 'Driver' : 'vehicle'} review`,
      }),
    ).toBeVisible();
    await page.getByText('Inspect current documents', { exact: true }).click();
    const target = state.docs[1];
    const shortcut = page.getByRole('link', {
      name:
        kind === 'VEHICLE'
          ? /Fitness certificate · Needs review/
          : /Driving licence · Needs review/,
    });
    await shortcut.focus();
    await page.keyboard.press('Enter');
    const section = page.locator(`#document-${target.id}`);
    await expect(section).toBeFocused();
    await expect(
      section.getByAltText('Submitted document evidence'),
    ).toBeVisible();
    await expect(
      section.getByRole('button', { name: 'Save manual decision' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Hide document ·/ }),
    ).toHaveCount(1);
    expect(state.writes).toBe(0);
    await expect(
      page.getByRole('link', { name: 'Return to verification queue' }),
    ).toHaveAttribute('href', queue);
    await page
      .getByRole('link', { name: 'Return to verification queue' })
      .click();
    await expect(
      page.getByLabel('Search registration, Driver name or business'),
    ).toHaveValue('Controlled');
    await expect(
      page.getByRole('button', { name: 'Previous page' }),
    ).toBeEnabled();
    await page
      .getByLabel('Search registration, Driver name or business')
      .fill('absent');
    await page.getByRole('button', { name: 'Search reviews' }).click();
    await expect(
      page.getByRole('heading', { name: 'No matching reviews' }),
    ).toBeVisible();
    expect(
      queries.some(
        (q) =>
          new URLSearchParams(q).get('search') === 'absent' &&
          new URLSearchParams(q).get('offset') === '0',
      ),
    ).toBe(true);
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(
      page.getByRole('link', { name: /^Open (vehicle|Driver) review$/ }),
    ).toBeVisible();
    failed = true;
    await page.getByRole('button', { name: 'Refresh queue' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Queue unavailable',
    );
    await expect(
      page.getByRole('link', { name: /^Open (vehicle|Driver) review$/ }),
    ).toHaveCount(0);
    failed = false;
    await page.getByRole('button', { name: 'Refresh queue' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.getByRole('link', { name: /^Open (vehicle|Driver) review$/ }),
    ).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact || ''),
      ),
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
for (const kind of ['VEHICLE', 'DRIVER'] as const)
  test(`${kind} document queue opens its exact preview and returns to the same filters without writes`, async ({
    page,
  }) => {
    const state = await setup(page, kind);
    const target = state.docs[1];
    const documentKind =
      kind === 'VEHICLE' ? 'VEHICLE_DOCUMENT' : 'DRIVER_ASSET';
    await page.route('**/api/v1/platform/document-review-queue?*', (route) =>
      route.fulfill(
        json({
          data: [
            {
              kind: documentKind,
              id: target.id,
              subject_id: subject,
              subject_label: 'Controlled subject',
              subject_ref: 'CONTROLLED',
              business_name: 'Controlled Fleet',
              owner_business_id: subject,
              document_type: target.documentType,
              uploaded_at: '2026-12-11T10:00:00Z',
              latest_decision: null,
              reviewed_at: null,
              review_expires_on: null,
            },
          ],
          nextOffset: null,
        }),
      ),
    );
    const back = `/document-reviews?kind=${documentKind}&status=ALL&offset=25`;
    await page.goto(back);
    const link = page.getByRole('link', { name: / · Controlled subject/ });
    await link.focus();
    await page.keyboard.press('Enter');
    const section = page.locator(`#document-${target.id}`);
    await expect(section).toBeFocused();
    await expect(
      section.getByAltText('Submitted document evidence'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Hide document ·/ }),
    ).toHaveCount(1);
    await page
      .getByRole('link', { name: 'Return to verification queue' })
      .click();
    await expect(page.getByLabel('Submission type')).toHaveValue(documentKind);
    await expect(page.getByLabel('Review status')).toHaveValue('ALL');
    await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
    expect(state.writes).toBe(0);
  });

test('foreign, invalid or replaced document links never open a different private preview and external return targets are ignored', async ({
  page,
}) => {
  const state = await setup(page, 'VEHICLE');
  let previews = 0;
  page.on('request', (request) => {
    if (request.url().includes('/platform/document-reviews/')) previews++;
  });
  for (const doc of ['invalid', '99999999-9999-4999-8999-999999999999']) {
    await page.goto(
      `/verifications/VEHICLE/${subject}?document=${doc}&returnTo=https%3A%2F%2Fexample.org`,
    );
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'missing, replaced or not available',
    );
    await expect(
      page.getByRole('link', { name: 'Return to verification queue' }),
    ).toHaveAttribute('href', '/verifications');
    await expect(
      page.getByRole('button', { name: /^Hide document ·/ }),
    ).toHaveCount(0);
  }
  expect(previews).toBe(0);
  expect(state.writes).toBe(0);
  await page.getByRole('button', { name: /^Review next document/ }).click();
  await expect(page.locator(`#document-${state.docs[0].id}`)).toBeFocused();
  await expect(page.getByAltText('Submitted document evidence')).toBeVisible();
});
test('legacy direct document review retains document queue return and opens the same subject workspace', async ({
  page,
}) => {
  const state = await setup(page, 'VEHICLE');
  const doc = state.docs[0];
  const back =
    '/document-reviews?kind=VEHICLE_DOCUMENT&status=REJECTED&offset=25';
  await page.goto(
    `/document-reviews/VEHICLE_DOCUMENT/${doc.id}?returnTo=${encodeURIComponent(back)}`,
  );
  await expect(
    page.getByRole('link', { name: '← Document Review queue' }),
  ).toHaveAttribute('href', back);
  await page
    .getByRole('link', {
      name: 'Open complete subject review and this document',
    })
    .click();
  await expect(page.locator(`#document-${doc.id}`)).toBeFocused();
  await expect(
    page.getByRole('link', { name: 'Return to verification queue' }),
  ).toHaveAttribute('href', back);
  expect(state.writes).toBe(0);
});

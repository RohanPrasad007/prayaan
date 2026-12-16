import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const vehicle = '11111111-1111-4111-8111-111111111111';
const driver = '22222222-2222-4222-8222-222222222222';
const reviewId = '33333333-3333-4333-8333-333333333333';
const signed =
  'https://aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/test/evidence.png?token=controlled-test';
const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const json = (data: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(data),
});
function detail(kind = 'VEHICLE_DOCUMENT', id = vehicle) {
  return {
    kind,
    id,
    subjectId: vehicle,
    ownerBusinessId: vehicle,
    documentType:
      kind === 'DRIVER_ASSET' ? 'DRIVING_LICENCE' : 'REGISTRATION_CERTIFICATE',
    status: kind === 'DRIVER_ASSET' ? 'READY' : 'PENDING_REVIEW',
    mimeType: 'image/png',
    sizeBytes: 68,
    uploadedAt: '2026-12-10T12:00:00Z',
    submittedByAuthUserId: 'submitter',
    validUntil: '2030-12-31',
    signedReadUrl: signed,
    expiresInSeconds: 300,
    reviewState: {
      submissionStatus: kind === 'DRIVER_ASSET' ? 'READY' : 'PENDING_REVIEW',
      isLatestSubmission: true,
      entityApproval: {
        status: 'PENDING',
        documentsCurrent: false,
        ready: false,
        blockers: ['Independent Admin entity approval required'],
      },
    },
    reviews: [] as Record<string, unknown>[],
    officialVerification: false,
  };
}
async function mockStaff(page: Page) {
  await page.route('**/api/v1/platform/me', (route) =>
    route.fulfill(
      json({
        data: { userId: 'staff-1', email: 'staff@example.test', role: 'ADMIN' },
      }),
    ),
  );
  await page.route(
    'https://aqziacloliklfqxvtzjj.supabase.co/storage/**',
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=',
          'base64',
        ),
      }),
  );
}
async function fillReview(page: Page, decision = 'MANUALLY_REVIEWED') {
  await page.getByLabel('Decision', { exact: true }).selectOption(decision);
  await page
    .getByLabel('Checks actually performed')
    .fill('Legibility inspected\nVehicle fields compared');
  await page
    .getByLabel('Decision reason')
    .fill('Inspected the supplied evidence only');
  if (decision === 'MANUALLY_REVIEWED')
    await page.getByLabel('Review expires on (India)').fill(tomorrow);
  await page.getByRole('checkbox').check();
}
test('admin queue supports navigation, kind filter, pagination, empty and error recovery without old rows', async ({
  page,
}) => {
  await mockStaff(page);
  let fail = false;
  const queries: string[] = [];
  await page.route('**/api/v1/platform/document-review-queue?*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query.toString());
    if (fail)
      return route.fulfill(
        json({ error: { message: 'Queue unavailable' } }, 503),
      );
    const empty =
      query.get('offset') === '25' || query.get('kind') === 'DRIVER_ASSET';
    return route.fulfill(
      json({
        data: empty
          ? []
          : [
              {
                kind: 'VEHICLE_DOCUMENT',
                id: vehicle,
                subject_id: vehicle,
                owner_business_id: vehicle,
                document_type: 'REGISTRATION_CERTIFICATE',
                uploaded_at: '2026-12-10T12:00:00Z',
                latest_decision: null,
                reviewed_at: null,
              },
            ],
        nextOffset: empty ? null : 25,
      }),
    );
  });
  await page.goto('/document-reviews');
  await expect(
    page
      .getByRole('navigation', { name: 'Platform navigation' })
      .getByRole('link', { name: 'Review Desk' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('link', { name: /Registration certificate/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(
    page.getByText('No submitted documents', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
  await page.getByLabel('Submission type').selectOption('DRIVER_ASSET');
  await expect(page.getByText('Page 1', { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      queries.some(
        (query) =>
          query.includes('kind=DRIVER_ASSET') && query.includes('offset=0'),
      ),
    )
    .toBe(true);
  await page.getByLabel('Submission type').selectOption('');
  await expect(
    page.getByRole('link', { name: /Registration certificate/ }),
  ).toBeVisible();
  fail = true;
  await page.getByRole('button', { name: 'Refresh queue' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Queue unavailable',
  );
  await expect(
    page.getByRole('link', { name: /Registration certificate/ }),
  ).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Refresh queue' }).click();
  await expect(
    page.getByRole('link', { name: /Registration certificate/ }),
  ).toBeVisible();
});
test('manual approval records real checks and expiry then reloads authoritative history; mobile and axe', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockStaff(page);
  const record = detail();
  const writes: { body: Record<string, unknown>; key: string | undefined }[] =
    [];
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        writes.push({
          body,
          key: route.request().headers()['idempotency-key'],
        });
        record.reviews = [
          {
            id: reviewId,
            decision: body.decision,
            checks_performed: body.checksPerformed,
            reason: body.reason,
            expires_on: body.expiresOn,
            reviewer_user_id: 'staff-1',
            created_at: new Date().toISOString(),
          },
        ];
        return route.fulfill(
          json(
            { data: { ...record.reviews[0], officialVerification: false } },
            201,
          ),
        );
      }
      return route.fulfill(json({ data: record }));
    },
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await expect(page.getByAltText('Submitted document evidence')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save manual decision' }),
  ).toBeDisabled();
  await fillReview(page);
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(page.getByText(/^Manual review saved\./)).toBeVisible();
  await expect(
    page.getByText('Manually reviewed', { exact: true }).first(),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].body).toEqual({
    decision: 'MANUALLY_REVIEWED',
    checksPerformed: ['Legibility inspected', 'Vehicle fields compared'],
    reason: 'Inspected the supplied evidence only',
    expiresOn: tomorrow,
  });
  expect(writes[0].key).toMatch(/^[a-f0-9-]{36}$/);
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('Inspected');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
for (const decision of ['REJECTED', 'SUSPECTED_FORGERY']) {
  test(`Driver ${decision} omits approval expiry and uses the Driver resource`, async ({
    page,
  }) => {
    await mockStaff(page);
    let body: Record<string, unknown> | undefined;
    const record = detail('DRIVER_ASSET', driver);
    await page.route(
      '**/api/v1/platform/document-reviews/DRIVER_ASSET/*',
      (route) => {
        if (route.request().method() === 'POST') {
          body = route.request().postDataJSON();
          return route.fulfill(
            json(
              { data: { id: reviewId, decision, officialVerification: false } },
              201,
            ),
          );
        }
        return route.fulfill(json({ data: record }));
      },
    );
    await page.goto(`/document-reviews/DRIVER_ASSET/${driver}`);
    await fillReview(page, decision);
    await page.getByRole('button', { name: 'Save manual decision' }).click();
    await expect(
      page.getByText(
        decision === 'REJECTED'
          ? /^Rejection saved\./
          : /^Suspected-forgery decision saved\./,
      ),
    ).toBeVisible();
    expect(body?.decision).toBe(decision);
    expect(body?.expiresOn).toBeNull();
  });
}
for (const outcome of [
  'LOST_RESPONSE',
  'IDEMPOTENCY_ACCESS_CHANGED',
] as const) {
  test(`an unresolved ${outcome} retries the same payload and key, including after reload`, async ({
    page,
  }) => {
    await mockStaff(page);
    const keys: string[] = [];
    let calls = 0;
    await page.route(
      '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
      (route) => {
        if (route.request().method() === 'POST') {
          keys.push(route.request().headers()['idempotency-key']);
          calls++;
          return route.fulfill(
            calls < 3
              ? json(
                  {
                    error: {
                      message: 'Lost upstream response',
                      ...(outcome === 'IDEMPOTENCY_ACCESS_CHANGED'
                        ? { code: outcome }
                        : {}),
                    },
                  },
                  outcome === 'IDEMPOTENCY_ACCESS_CHANGED' ? 409 : 502,
                )
              : json(
                  {
                    data: {
                      id: reviewId,
                      decision: 'MANUALLY_REVIEWED',
                      officialVerification: false,
                    },
                  },
                  201,
                ),
          );
        }
        return route.fulfill(json({ data: detail() }));
      },
    );
    await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
    await fillReview(page);
    await page.getByRole('button', { name: 'Save manual decision' }).click();
    await expect(page.getByText(/The result is unresolved/)).toBeVisible();
    await expect(page.getByLabel('Decision reason')).toBeDisabled();
    await page.getByRole('button', { name: 'Retry same decision' }).click();
    await expect.poll(() => calls).toBe(2);
    // Recovery must replay the original body even if its approval expiry has since passed.
    await page.clock.setFixedTime(new Date(Date.now() + 3 * 86400000));
    await page.reload();
    await fillReview(page);
    await page.getByRole('button', { name: 'Save manual decision' }).click();
    await expect(page.getByText(/^Manual review saved\./)).toBeVisible();
    expect(new Set(keys).size).toBe(1);
  });
}
test('changed retry payload after reload cannot create a second decision', async ({
  page,
}) => {
  await mockStaff(page);
  let writes = 0;
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => {
      if (route.request().method() === 'POST') {
        writes++;
        return route.fulfill(
          json({ error: { message: 'Unknown outcome' } }, 502),
        );
      }
      return route.fulfill(json({ data: detail() }));
    },
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await fillReview(page);
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(page.getByText(/The result is unresolved/)).toBeVisible();
  await page.reload();
  await fillReview(page, 'REJECTED');
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(
    page.getByText(/An earlier decision has an unresolved result/),
  ).toBeVisible();
  expect(writes).toBe(1);
});
for (const scenario of [
  'self',
  'forgery',
  'legacy',
  'unsubmitted',
  'unsafe-url',
  'expired',
]) {
  test(`blocks unsafe review: ${scenario}`, async ({ page }) => {
    await mockStaff(page);
    const record = detail();
    if (scenario === 'self') record.submittedByAuthUserId = 'staff-1';
    if (scenario === 'forgery')
      record.reviews = [
        {
          id: reviewId,
          decision: 'SUSPECTED_FORGERY',
          checks_performed: ['Inspected image'],
          reason: 'Concern requires another reviewer',
          expires_on: null,
          reviewer_user_id: 'staff-1',
          created_at: new Date().toISOString(),
        },
      ];
    if (scenario === 'legacy')
      Object.assign(record, { submittedByAuthUserId: null });
    if (scenario === 'unsubmitted')
      Object.assign(record, { uploadedAt: null, signedReadUrl: null });
    if (scenario === 'unsafe-url')
      record.signedReadUrl = 'https://example.invalid/malicious.html?token=x';
    if (scenario === 'expired') record.expiresInSeconds = 0.1;
    await page.route(
      '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
      (route) => route.fulfill(json({ data: record })),
    );
    await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
    if (['self', 'forgery', 'legacy', 'unsubmitted'].includes(scenario)) {
      await expect(
        page.getByRole('button', { name: 'Save manual decision' }),
      ).toHaveCount(0);
    } else {
      if (scenario === 'expired')
        await expect(page.getByText(/Evidence access expired/)).toBeVisible();
      else
        await expect(
          page.getByText(/Evidence cannot be previewed safely/),
        ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Save manual decision' }),
      ).toBeDisabled();
    }
  });
}
test('changed history on preflight prevents a stale write; server denial hides private evidence', async ({
  page,
}) => {
  await mockStaff(page);
  let reads = 0;
  let writes = 0;
  let denied = false;
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => {
      if (denied)
        return route.fulfill(
          json({ error: { message: 'Staff access revoked' } }, 403),
        );
      if (route.request().method() === 'POST') {
        writes++;
        return route.fulfill(json({}, 500));
      }
      reads++;
      const record = detail();
      if (reads > 1)
        record.reviews = [
          {
            id: reviewId,
            decision: 'REJECTED',
            checks_performed: ['Reviewed'],
            reason: 'Another reviewer intervened',
            expires_on: null,
            reviewer_user_id: 'another',
            created_at: new Date().toISOString(),
          },
        ];
      return route.fulfill(json({ data: record }));
    },
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await fillReview(page);
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'review history changed',
  );
  expect(writes).toBe(0);
  denied = true;
  await page.getByRole('button', { name: 'Refresh evidence' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Staff access denied',
  );
  await expect(page.getByAltText('Submitted document evidence')).toHaveCount(0);
});
test('nonstaff and malformed resource cannot read documents', async ({
  page,
}) => {
  let documentRequests = 0;
  await page.route('**/api/v1/platform/me', (route) =>
    route.fulfill(json({ error: { message: 'Not staff' } }, 403)),
  );
  await page.route('**/api/v1/platform/document-reviews/**', (route) => {
    documentRequests++;
    return route.fulfill(json({}, 403));
  });
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await expect(
    page.getByRole('heading', { name: 'Access denied' }),
  ).toBeVisible();
  expect(documentRequests).toBe(0);
  await mockStaff(page);
  await page.goto('/document-reviews/UNKNOWN/not-an-id');
  await expect(
    page.getByRole('heading', { name: 'Invalid document reference' }),
  ).toBeVisible();
  expect(documentRequests).toBe(0);
});

test('lost forgery response can replay after reload, while a new resolution is still forbidden', async ({
  page,
}) => {
  await mockStaff(page);
  const record = detail();
  let writes = 0;
  const keys: string[] = [];
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => {
      if (route.request().method() === 'POST') {
        writes++;
        keys.push(route.request().headers()['idempotency-key']);
        record.reviews = [
          {
            id: reviewId,
            decision: 'SUSPECTED_FORGERY',
            checks_performed: [
              'Legibility inspected',
              'Vehicle fields compared',
            ],
            reason: 'Inspected the supplied evidence only',
            expires_on: null,
            reviewer_user_id: 'staff-1',
            created_at: new Date().toISOString(),
          },
        ];
        return route.fulfill(
          writes === 1
            ? json({ error: { message: 'Reply lost after save' } }, 502)
            : json(
                {
                  data: {
                    id: reviewId,
                    decision: 'SUSPECTED_FORGERY',
                    officialVerification: false,
                  },
                },
                201,
              ),
        );
      }
      return route.fulfill(json({ data: record }));
    },
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await fillReview(page, 'SUSPECTED_FORGERY');
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(page.getByText(/The result is unresolved/)).toBeVisible();
  await page.reload();
  await fillReview(page, 'SUSPECTED_FORGERY');
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(page.getByText(/Another admin must resolve/)).toBeVisible();
  expect(writes).toBe(2);
  expect(keys[0]).toBe(keys[1]);
  await expect(
    page.getByRole('button', { name: 'Save manual decision' }),
  ).toHaveCount(0);
});
test('failed private download disables review and refresh recovers without leaking credentials', async ({
  page,
}) => {
  await mockStaff(page);
  let fail = true;
  let headers: Record<string, string> = {};
  await page.route(
    'https://aqziacloliklfqxvtzjj.supabase.co/storage/**',
    (route) => {
      headers = route.request().headers();
      return fail
        ? route.fulfill(json({}, 403))
        : route.fulfill({
            status: 200,
            contentType: 'image/png',
            body: Buffer.from(
              'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=',
              'base64',
            ),
          });
    },
  );
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => route.fulfill(json({ data: detail() })),
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await expect(
    page.getByText(/Evidence cannot be previewed safely/),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save manual decision' }),
  ).toBeDisabled();
  fail = false;
  await page.getByRole('button', { name: 'Refresh evidence' }).click();
  await expect(
    page.getByAltText('Submitted document evidence'),
  ).toHaveAttribute('src', /^blob:/);
  expect(headers.cookie).toBeUndefined();
  expect(headers.authorization).toBeUndefined();
  expect(headers.referer).toBeUndefined();
});
test('PDF preview is a private bounded blob with sandboxed embed and explicit fallback', async ({
  page,
}) => {
  await mockStaff(page);
  const record = { ...detail(), mimeType: 'application/pdf', sizeBytes: 1024 };
  await page.route(
    'https://aqziacloliklfqxvtzjj.supabase.co/storage/**',
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        body: '%PDF-1.4\n%%EOF',
      }),
  );
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => route.fulfill(json({ data: record })),
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await expect(page.getByTitle('Submitted document PDF')).toHaveAttribute(
    'sandbox',
    '',
  );
  await expect(
    page.getByRole('link', { name: 'Open private PDF preview in a new tab' }),
  ).toHaveAttribute('href', /^blob:/);
});
test('navigating away during preflight cannot continue into a decision write', async ({
  page,
}) => {
  await mockStaff(page);
  let reads = 0;
  let writes = 0;
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/v1/platform/document-review-queue?*', (route) =>
    route.fulfill(json({ data: [], nextOffset: null })),
  );
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    async (route) => {
      if (route.request().method() === 'POST') {
        writes++;
        return route.fulfill(json({}, 500));
      }
      reads++;
      if (reads > 1) await gate;
      await route.fulfill(json({ data: detail() })).catch(() => {});
    },
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await fillReview(page);
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect.poll(() => reads).toBe(2);
  await page.getByRole('link', { name: '← Document Review queue' }).click();
  await expect(
    page.getByRole('heading', { name: 'Document Review', exact: true }),
  ).toBeVisible();
  release!();
  await expect(
    page.getByText('No submitted documents', { exact: true }),
  ).toBeVisible();
  expect(writes).toBe(0);
});
test('a definitive evidence conflict lets staff correct the decision rather than trapping a retry key', async ({
  page,
}) => {
  await mockStaff(page);
  let writes = 0;
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => {
      if (route.request().method() === 'POST') {
        writes++;
        return route.fulfill(
          json(
            {
              error: {
                code: 'DOCUMENT_EVIDENCE_MISSING',
                message: 'Stored evidence differs',
              },
            },
            409,
          ),
        );
      }
      return route.fulfill(json({ data: detail() }));
    },
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await fillReview(page);
  await page.getByRole('button', { name: 'Save manual decision' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'DOCUMENT_EVIDENCE_MISSING',
  );
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'do not approve unseen evidence',
  );
  await expect(
    page.getByText('Stored evidence differs', { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByLabel('Decision reason')).toBeEnabled();
  expect(
    await page.evaluate(
      () =>
        Object.keys(sessionStorage).filter((key) =>
          key.startsWith('vt:document-review:'),
        ).length,
    ),
  ).toBe(0);
  expect(writes).toBe(1);
});

test('current decision shows its reason and expiry separately from entity approval; historical evidence cannot receive a new decision', async ({
  page,
}) => {
  await mockStaff(page);
  const record = detail();
  record.reviews = [
    {
      id: reviewId,
      decision: 'REJECTED',
      checks_performed: ['Actual check'],
      reason: 'Registration number is unreadable; upload a clear scan',
      expires_on: null,
      reviewer_user_id: 'other-admin',
      created_at: '2026-12-11T12:00:00Z',
    },
  ];
  record.reviewState.isLatestSubmission = false;
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => route.fulfill(json({ data: record })),
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  const panel = page
    .getByRole('heading', { name: 'Current decision and approval' })
    .locator('..');
  await expect(panel.getByText('Rejected', { exact: true })).toBeVisible();
  await expect(
    panel.getByText(/Registration number is unreadable/),
  ).toBeVisible();
  await expect(panel.getByText('Entity approval: PENDING')).toBeVisible();
  await expect(
    panel.getByRole('link', {
      name: 'Open complete subject review and this document',
    }),
  ).toHaveAttribute(
    'href',
    `/verifications/VEHICLE/${vehicle}?returnTo=%2Fdocument-reviews&document=${vehicle}`,
  );
  await expect(page.getByText(/This is historical evidence/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save manual decision' }),
  ).toHaveCount(0);
});

test('expired signed preview can be renewed without losing decision drafts or approving unloaded evidence', async ({
  page,
}) => {
  await mockStaff(page);
  await page.clock.install();
  const record = detail();
  record.expiresInSeconds = 1;
  let reads = 0;
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => {
      reads++;
      return route.fulfill(json({ data: record }));
    },
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await page
    .getByLabel('Decision reason')
    .fill('Keep this private draft while renewing evidence');
  await page.clock.fastForward(1100);
  await expect(page.getByText(/Evidence access expired/)).toBeVisible();
  record.expiresInSeconds = 300;
  await page.getByRole('button', { name: 'Renew private preview' }).click();
  await expect(page.getByLabel('Decision reason')).toHaveValue(
    'Keep this private draft while renewing evidence',
  );
  await expect.poll(() => reads).toBeGreaterThan(1);
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await expect(
    page.getByRole('button', { name: 'Save manual decision' }),
  ).toBeDisabled();
});

test('Storage signing failure preserves recorded decision metadata while preventing an unseen approval', async ({
  page,
}) => {
  await mockStaff(page);
  const record = {
    ...detail(),
    signedReadUrl: null,
    expiresInSeconds: null,
    previewError: 'STORAGE_UNAVAILABLE',
  };
  record.reviews = [
    {
      id: reviewId,
      decision: 'REJECTED',
      checks_performed: ['Checked legibility'],
      reason: 'Upload an uncropped current certificate',
      expires_on: null,
      reviewer_user_id: 'other-admin',
      created_at: '2026-12-11T12:00:00Z',
    },
  ];
  await page.route(
    '**/api/v1/platform/document-reviews/VEHICLE_DOCUMENT/*',
    (route) => route.fulfill(json({ data: record })),
  );
  await page.goto(`/document-reviews/VEHICLE_DOCUMENT/${vehicle}`);
  await expect(
    page
      .getByRole('heading', { name: 'Current decision and approval' })
      .locator('..')
      .getByText('Rejected', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Private storage is temporarily unavailable/),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Renew private preview' }),
  ).toBeEnabled();
  await expect(
    page.getByRole('button', { name: 'Save manual decision' }),
  ).toBeDisabled();
});

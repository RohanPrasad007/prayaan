import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  collectLocalizationInventory,
  inspectLocalizationSource,
} from './audit-localization.mjs';

const catalogues = new Set(
  [
    'overview',
    'shell',
    'queues',
    'cases',
    'access',
    'records',
    'reviews',
    'verification',
    'document-form',
    'subject-review',
  ].map((name) => `apps/admin-web/src/i18n/${name}.ts`),
);
// These typed presenters select registered keys or preserve original source data.
// Their implementations remain scanned; this is not a wildcard helper exemption.
const presenters = {
  'apps/admin-web/src/components/workspace-review.tsx': [
    'field',
    'formatValue',
    'presentation.field',
    'presentation.type',
    'presentation.value',
    'presentation.status',
  ],
  'apps/admin-web/src/components/workspace-queue.tsx': ['statusLabel'],
  'apps/admin-web/src/components/document-review-form.tsx': [
    'verification.documentLabel',
    'verification.documentStatus',
  ],
  'apps/admin-web/src/app/(admin)/staff/page.tsx': ['roleLabel'],
  'apps/admin-web/src/app/(admin)/verifications/page.tsx': [
    'documentLabel',
    'documentStatus',
  ],
  'apps/admin-web/src/app/(admin)/verifications/[kind]/[id]/page.tsx': [
    'verification.t',
    'documentLabel',
    'documentStatus',
  ],
  'apps/admin-web/src/app/(admin)/document-reviews/page.tsx': ['documentLabel'],
  'apps/admin-web/src/app/(admin)/lookup/page.tsx': [
    'presentation.field',
    'presentation.type',
    'presentation.value',
    'presentation.status',
  ],
  'apps/admin-web/src/app/(admin)/records/[type]/[id]/page.tsx': [
    'presentation.field',
    'presentation.type',
    'presentation.value',
    'presentation.status',
  ],
};
export function inspectAdminSource(source, filename) {
  return inspectLocalizationSource(source, filename, {
    strict: true,
    catalogue: catalogues.has(filename),
    translatedCalls: presenters[filename] ?? [],
  });
}
export const adminExceptions = JSON.parse(
  readFileSync(
    new URL('./admin-localization-exceptions.json', import.meta.url),
    'utf8',
  ),
);
const identity = ({ file, kind, text }) => JSON.stringify([file, kind, text]);

/** Exact occurrences, including stale exceptions, fail closed; no broad baseline. */
export function checkAdminFindings(findings, exceptions = adminExceptions) {
  const allowed = new Map();
  const errors = [];
  for (const entry of exceptions) {
    const key = identity(entry);
    if (
      allowed.has(key) ||
      !entry.reason?.trim() ||
      !Number.isInteger(entry.count) ||
      entry.count < 1
    ) {
      errors.push(`Invalid or duplicate exception: ${key}`);
      continue;
    }
    allowed.set(key, entry);
  }
  const counts = new Map();
  for (const finding of findings) {
    const key = identity(finding);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!allowed.has(key))
      errors.push(
        `${finding.file}:${finding.line}:${finding.column} ${finding.kind}: ${finding.text}`,
      );
  }
  for (const [key, entry] of allowed) {
    const actual = counts.get(key) ?? 0;
    if (actual !== entry.count)
      errors.push(
        `Exception occurrence drift (${actual}, expected ${entry.count}): ${key}`,
      );
  }
  return errors;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const [inventory] = collectLocalizationInventory({
    surfaces: ['apps/admin-web/src'],
    inspect: inspectAdminSource,
  });
  const findings = inventory.files.flatMap(({ file, candidates }) =>
    candidates.map((candidate) => ({ file, ...candidate })),
  );
  const errors = checkAdminFindings(findings);
  if (errors.length) {
    console.error(
      `Admin localization source check failed:\n${errors.join('\n')}`,
    );
    process.exitCode = 1;
  } else
    console.log(
      `Admin static copy check passed: ${inventory.files.length} source files, ${findings.length} exact reviewed technical/fallback occurrences. Catalogue parity is checked by test:i18n; this is not runtime/fluent acceptance.`,
    );
}

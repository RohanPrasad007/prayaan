import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import {
  collectLocalizationInventory,
  inspectLocalizationSource,
} from './audit-localization.mjs';
import { checkAdminFindings as checkExactOccurrences } from './check-admin-localization.mjs';

export const dashboardSurface = 'apps/fleet-owner/src/app/(portal)/dashboard';
export const dashboardCatalogue = 'apps/fleet-owner/src/i18n/dashboard.ts';
const view = `${dashboardSurface}/view.tsx`;

// Reuse the existing fail-closed matcher; do not add a broad English baseline.
export const dashboardExceptions = [
  {
    file: view,
    kind: 'expression',
    text: 'FLEET_DASHBOARD_UNAVAILABLE',
    count: 1,
    reason:
      'Bounded diagnostic code accompanies translated recovery; it is not prose.',
  },
  {
    file: view,
    kind: 'jsx',
    text: 't ·',
    count: 1,
    reason:
      'Canonical metric tonne symbol and separator; quantity is locale formatted.',
  },
  {
    file: view,
    kind: 'jsx',
    text: 'm³',
    count: 1,
    reason: 'Canonical cubic-metre symbol; quantity is locale formatted.',
  },
];

export function inspectFleetDashboardSource(source, filename) {
  return inspectLocalizationSource(source, filename, {
    strict: true,
    catalogue: filename === dashboardCatalogue,
    // These implementations remain scanned. They only present registered keys or numbers.
    translatedCalls: filename === view ? ['status', 'number'] : [],
  });
}

export function checkFleetDashboardFindings(
  findings,
  exceptions = dashboardExceptions,
) {
  return checkExactOccurrences(findings, exceptions);
}

export function collectFleetDashboardFindings() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  // Every new source file in the Dashboard route directory is included automatically.
  const [inventory] = collectLocalizationInventory({
    surfaces: [dashboardSurface],
    inspect: inspectFleetDashboardSource,
  });
  if (!inventory.files.some((row) => row.file === view))
    throw new Error('Missing guarded Fleet Dashboard view');
  const files = [
    ...inventory.files,
    {
      file: dashboardCatalogue,
      candidates: inspectFleetDashboardSource(
        readFileSync(resolve(root, dashboardCatalogue), 'utf8'),
        dashboardCatalogue,
      ),
    },
  ];
  return {
    files: files.map((row) => row.file),
    findings: files.flatMap((row) =>
      row.candidates.map((finding) => ({ file: row.file, ...finding })),
    ),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const { files, findings } = collectFleetDashboardFindings();
  const errors = checkFleetDashboardFindings(findings);
  if (errors.length) {
    console.error(
      `Fleet Dashboard localization source check failed:\n${errors.join('\n')}`,
    );
    process.exitCode = 1;
  } else
    console.log(
      `Fleet Dashboard static copy check passed: ${files.length} scoped source files, ${findings.length} exact technical occurrences. Other Fleet routes, runtime and fluent acceptance are not certified.`,
    );
}

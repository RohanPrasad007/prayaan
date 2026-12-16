import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  collectLocalizationInventory,
  inspectLocalizationSource,
} from './audit-localization.mjs';
import { checkAdminFindings as checkExactOccurrences } from './check-admin-localization.mjs';
import {
  dashboardSurface,
  dashboardCatalogue,
  dashboardExceptions,
  inspectFleetDashboardSource,
} from './check-fleet-dashboard-localization.mjs';

export const fleetConvertedSurfaces = [
  'apps/fleet-owner/src/app/(auth)',
  'apps/fleet-owner/src/app/(onboarding)',
  'apps/fleet-owner/src/components/navigation',
  dashboardSurface,
  'apps/fleet-owner/src/app/(portal)/profile',
  'apps/fleet-owner/src/app/(portal)/notifications',
];
export const fleetConvertedFiles = [
  'apps/fleet-owner/src/routes/ProtectedRoute.tsx',
  'apps/fleet-owner/src/app/language-provider.tsx',
  'apps/fleet-owner/src/components/auth/FleetAuthLanguage.tsx',
  'apps/fleet-owner/src/components/auth/FleetSessionLoading.tsx',
  'apps/fleet-owner/src/components/auth/FleetOnboardingBoundary.tsx',
  'apps/fleet-owner/src/features/ratings/FleetReliability.tsx',
  'apps/fleet-owner/src/features/ratings/use-rating-scope.ts',
];
export const fleetCatalogues = new Set([
  ...[
    'auth',
    'access',
    'onboarding',
    'navigation',
    'profile',
    'notifications',
  ].map((name) => `apps/fleet-owner/src/i18n/${name}.ts`),
  dashboardCatalogue,
]);
const base = 'apps/fleet-owner/src/';
const entry = (file, kind, text, count, reason) => ({
  file: base + file,
  kind,
  text,
  count,
  reason,
});
export const fleetExceptions = [
  ...dashboardExceptions,
  entry(
    'app/(portal)/notifications/view.tsx',
    'jsx',
    'FLEET_NOTIFICATIONS_UNAVAILABLE',
    2,
    'Bounded inbox loading/refresh diagnostic with translated explicit recovery, never server prose.',
  ),
  entry(
    'app/(portal)/profile/view.tsx',
    'expression',
    'FLEET_PROFILE_UNAVAILABLE',
    1,
    'Bounded profile diagnostic with translated recovery, never arbitrary server prose.',
  ),
  entry(
    'app/(portal)/profile/view.tsx',
    'jsx',
    'FLEET_SIGN_OUT_UNCONFIRMED',
    1,
    'Bounded explicit sign-out recovery diagnostic; no private revocation text.',
  ),
  entry(
    'features/ratings/FleetReliability.tsx',
    'jsx',
    'FLEET_RATINGS_UNAVAILABLE',
    1,
    'Bounded independent ratings diagnostic with translated explicit retry.',
  ),
  entry(
    'app/(auth)/login/view.tsx',
    'notice',
    'email',
    2,
    'RHF field identity; rendered validation uses the registered translation key.',
  ),
  entry(
    'app/(auth)/verify-otp/view.tsx',
    'notice',
    'emailMissing',
    2,
    'Stable error identity, translated at render time without changing OTP state.',
  ),
  entry(
    'app/(auth)/verify-otp/view.tsx',
    'metadata',
    'otpInvalid',
    1,
    'Stable validation identity passed to localized recovery, not displayed as prose.',
  ),
  entry(
    'app/(onboarding)/onboarding/view.tsx',
    'jsx',
    'GSTIN',
    1,
    'Official identifier acronym retained in every language; surrounding label and help are translated.',
  ),
  ...[
    ['throttled', 'Registered recovery key'],
    ['FLEET_SESSION_THROTTLED', 'Bounded protocol diagnostic'],
    ['signOutFailed', 'Registered recovery key'],
    ['FLEET_SIGN_OUT_UNCONFIRMED', 'Bounded protocol diagnostic'],
    ['unavailable', 'Registered recovery key'],
    ['FLEET_SESSION_UNAVAILABLE', 'Bounded protocol diagnostic'],
  ].map(([text, reason]) =>
    entry(
      'routes/ProtectedRoute.tsx',
      'return',
      text,
      1,
      `${reason}; its renderer supplies localized guidance.`,
    ),
  ),
  entry(
    'i18n/auth.ts',
    'return',
    'verifyFailed',
    1,
    'Fallback catalogue key from a bounded error-key selector; never raw server prose.',
  ),
  entry(
    'i18n/onboarding.ts',
    'return',
    'failed',
    1,
    'Fallback catalogue key from an own-property lookup; translated by the form.',
  ),
];

export function inspectFleetSource(source, file) {
  if (file.startsWith(`${dashboardSurface}/`) || file === dashboardCatalogue)
    return inspectFleetDashboardSource(source, file);
  return inspectLocalizationSource(source, file, {
    strict: true,
    catalogue: fleetCatalogues.has(file),
    translatedCalls:
      file === 'apps/fleet-owner/src/app/(portal)/profile/view.tsx'
        ? ['status']
        : [],
  });
}
export const checkFleetFindings = (findings, exceptions = fleetExceptions) =>
  checkExactOccurrences(findings, exceptions);
export function collectFleetFindings() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = collectLocalizationInventory({
    surfaces: fleetConvertedSurfaces,
    inspect: inspectFleetSource,
  }).flatMap((surface) => surface.files);
  for (const file of [...fleetConvertedFiles, ...fleetCatalogues])
    files.push({
      file,
      candidates: inspectFleetSource(
        readFileSync(resolve(root, file), 'utf8'),
        file,
      ),
    });
  if (!files.some((row) => row.file === `${dashboardSurface}/view.tsx`))
    throw new Error('Missing guarded Dashboard view');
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
  const { files, findings } = collectFleetFindings();
  const errors = checkFleetFindings(findings);
  if (errors.length) {
    console.error(
      `Converted Fleet localization source check failed:\n${errors.join('\n')}`,
    );
    process.exitCode = 1;
  } else
    console.log(
      `Converted Fleet static copy check passed: ${files.length} scoped files, ${findings.length} exact technical occurrences. Scope: auth, access, onboarding, navigation, root locale, Dashboard, Profile/ratings summary and notification controls. Original notification records, other routes/imported builders/runtime/fluent acceptance are not certified.`,
    );
}

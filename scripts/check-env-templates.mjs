import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { apiSchemaKeys } from './env-schema-keys.mjs';

const root = resolve(import.meta.dirname, '..');
const apps = ['api', 'fleet-owner', 'vendor-web', 'admin-web', 'driver'];
const ignoredRuntimeKeys = new Set([
  'NODE_ENV',
  'VERCEL',
  'VERCEL_GIT_COMMIT_SHA',
  'JEST_WORKER_ID',
  'VT_TEST_INSTALLED_MIGRATIONS', // Controlled test-runner switch, never app configuration.
]);
const serverOnlyWebKeys = new Set(['VT_API_BASE_URL', 'VT_API_BYPASS_SECRET']);
const errors = [];

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.[cm]?[jt]sx?$/.test(entry.name) ? [path] : [];
  });
}

function templateVariables(path) {
  const variables = new Map();
  for (const [index, line] of readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .entries()) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (!match) {
      errors.push(`${path}:${index + 1}: invalid variable declaration`);
      continue;
    }
    if (variables.has(match[1]))
      errors.push(`${path}:${index + 1}: duplicate ${match[1]}`);
    variables.set(match[1], match[2].replace(/^['"]|['"]$/g, ''));
  }
  return variables;
}

for (const app of apps) {
  const directory = join(root, 'apps', app);
  const template = templateVariables(join(directory, '.env.example'));
  const referenced = new Set();
  const appSource = [join(directory, 'src')];
  if (app === 'driver') appSource.push(join(directory, 'app'));
  for (const file of appSource.flatMap(sourceFiles)) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
      if (!ignoredRuntimeKeys.has(match[1])) referenced.add(match[1]);
      if (
        serverOnlyWebKeys.has(match[1]) &&
        (app === 'fleet-owner' ||
          app === 'vendor-web' ||
          app === 'admin-web') &&
        !file.endsWith(join('app', 'api', '[...path]', 'route.ts')) &&
        !file.endsWith(join('env', 'server.ts'))
      ) {
        errors.push(
          `${app}: ${match[1]} must only be read by a server-only module`,
        );
      }
    }
  }
  if (app === 'api') {
    const config = readFileSync(join(directory, 'src', 'config.ts'), 'utf8');
    const keys = apiSchemaKeys(config);
    if (!keys) errors.push('API configuration schema could not be located');
    else for (const key of keys) referenced.add(key);
  }
  for (const name of referenced) {
    if (!template.has(name))
      errors.push(`${app}: ${name} is used but absent from .env.example`);
  }
  if (app !== 'api') {
    for (const name of template.keys()) {
      const prefix = app === 'driver' ? 'EXPO_PUBLIC_' : 'NEXT_PUBLIC_';
      if (
        !name.startsWith(prefix) &&
        !(app !== 'driver' && serverOnlyWebKeys.has(name))
      ) {
        errors.push(`${app}: ${name} does not use ${prefix}`);
      }
    }
  }
  console.log(
    `${app}: ${template.size} template variables; ${referenced.size} referenced`,
  );
}

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(
    'Environment templates cover all statically referenced variables.',
  );
}

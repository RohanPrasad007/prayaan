import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const policy = JSON.parse(await readFile(path.join(root, 'config/dependency-versions.json'), 'utf8'));
const write = process.argv.includes('--write');
const sections = ['dependencies', 'devDependencies', 'optionalDependencies'];
const changes = new Map();

for (const [name, rule] of Object.entries(policy.managed)) {
  if (!/^\d+\.\d+\.\d+$/.test(rule.version) || !Array.isArray(rule.workspaces) || !rule.workspaces.length) {
    throw new Error(`Invalid dependency policy for ${name}`);
  }
  for (const workspace of rule.workspaces) {
    const file = path.join(root, workspace, 'package.json');
    const record = changes.get(file) ?? { json: JSON.parse(await readFile(file, 'utf8')), mismatches: [] };
    const section = sections.find((key) => Object.hasOwn(record.json[key] ?? {}, name));
    if (!section) throw new Error(`${workspace} does not declare managed dependency ${name}`);
    if (record.json[section][name] !== rule.version) {
      record.mismatches.push(`${workspace}: ${name} ${record.json[section][name]} → ${rule.version}`);
      record.json[section][name] = rule.version;
    }
    changes.set(file, record);
  }
}

const mismatches = [...changes.values()].flatMap((record) => record.mismatches);
if (mismatches.length && write) {
  for (const [file, record] of changes) {
    if (record.mismatches.length) await writeFile(file, `${JSON.stringify(record.json, null, 2)}\n`);
  }
  console.log(`Synchronized ${mismatches.length} workspace dependency declarations. Run npm install to update package-lock.json.`);
} else if (mismatches.length) {
  console.error(mismatches.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Managed dependency versions match across ${changes.size} workspaces.`);
}

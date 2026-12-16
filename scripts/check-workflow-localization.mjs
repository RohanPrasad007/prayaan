import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectLocalizationSource } from './audit-localization.mjs';
const ts = createRequire(
  new URL('../apps/driver/package.json', import.meta.url),
)('typescript');
const root = resolve(import.meta.dirname, '..');
// Strip bounded technical tokens before checking symbols; no nested quantifiers.
const technical = {
  test(value) {
    const remainder = value
      .replace(/\{expression\}/g, '')
      .replace(/\b(?:GSTIN|IST|PDF|VT|kg|km|mm|cm|g|t|m|L|W|H|v)\b/g, '');
    return /^[\d\s.,₹×±·/()%:–—+³ℹ-]*$/u.test(remainder);
  },
};
const diagnostic = /^[A-Z][A-Z0-9_]{2,80}$/;
const normalize = (value) =>
  value
    .replace(/\{\{\w+\}\}|\{expression\}/g, '{}')
    .replace(/\s+/g, ' ')
    .trim();
const translators = new Set([
  'vt',
  't',
  'workflowText',
  'workflowError',
  'driverCopy',
  'driverLabel',
  'referenceLabel',
]);
function translated(node) {
  if (!node) return false;
  if (ts.isCallExpression(node) && translators.has(node.expression.getText()))
    return true;
  return ts.forEachChild(node, translated) ?? false;
}
export function inspectWorkflowSource(
  source,
  filename = 'view.tsx',
  registered = new Set(),
) {
  const parsed = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true,
    filename.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const errors = [];
  const add = (node, reason) =>
    errors.push(
      `${filename}:${parsed.getLineAndCharacterOfPosition(node.getStart(parsed)).line + 1}: ${reason}`,
    );
  function visit(node) {
    if (
      ts.isJsxAttribute(node) &&
      ['key', 'id', 'name', 'htmlFor'].includes(node.name.getText()) &&
      translated(node.initializer)
    )
      add(
        node,
        'Translated text cannot determine React identity, field identity or label linkage',
      );
    if (
      ts.isBinaryExpression(node) &&
      ['===', '!==', '==', '!='].includes(node.operatorToken.getText()) &&
      translated(node)
    )
      add(node, 'Translated text cannot determine a business predicate');
    if (
      ts.isCallExpression(node) &&
      [
        'freightLabel',
        'assignmentLabel',
        'publicationLabel',
        'stockLabel',
        'billCondition',
      ].includes(node.expression.getText(parsed))
    ) {
      for (let parent = node.parent; parent; parent = parent.parent) {
        if (
          ts.isCallExpression(parent) &&
          translators.has(parent.expression.getText(parsed))
        )
          break;
        if (ts.isJsxExpression(parent)) {
          add(node, 'App-owned helper copy requires a presentation translator');
          break;
        }
        if (ts.isStatement(parent) || ts.isFunctionLike(parent)) break;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  for (const finding of inspectLocalizationSource(source, filename, {
    strict: true,
    translatedCalls: [...translators, 'workflowCount'],
  })) {
    const text = finding.text.trim();
    if (!text || technical.test(text) || diagnostic.test(text)) continue;
    if (finding.kind === 'jsx' || finding.kind === 'attribute')
      errors.push(
        `${filename}:${finding.line}: Untranslated rendered copy: ${text}`,
      );
    // Source builders and async feedback retain canonical values and are translated
    // only at display boundaries. Guard their prose against unregistered additions.
    if (
      ['notice', 'return', 'metadata'].includes(finding.kind) &&
      /[a-zA-Z]{2,}\s+[a-zA-Z]{2,}/.test(text) &&
      !/[<>]|(?:^|\s)[\w:[\]#./-]+(?:-[\w:[\]#./-]+){2}/.test(text) &&
      !registered.has(normalize(text))
    )
      errors.push(
        `${filename}:${finding.line}: App-owned prose lacks a registered translation: ${text}`,
      );
  }
  return errors;
}
function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory()
      ? sourceFiles(path)
      : /\.[jt]sx?$/.test(entry.name) &&
          !/\.(?:test|spec|stories)\.[jt]sx?$/.test(entry.name)
        ? [path]
        : [];
  });
}
export function checkWorkflowSources() {
  const errors = [];
  let count = 0;
  for (const app of ['vendor-web', 'fleet-owner', 'shared-ui']) {
    const base =
      app === 'shared-ui'
        ? join(root, 'packages/ui/src')
        : join(root, 'apps', app, 'src');
    const registered = new Set();
    for (const file of [
      ...sourceFiles(join(base, 'i18n')),
      ...sourceFiles(join(root, 'packages/i18n/src/locales')),
    ]) {
      const parsed = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      function collect(node) {
        if (ts.isStringLiteralLike(node)) registered.add(normalize(node.text));
        ts.forEachChild(node, collect);
      }
      collect(parsed);
    }
    for (const file of sourceFiles(base).filter(
      (file) => !/[\\/]i18n[\\/]/.test(file),
    )) {
      count++;
      errors.push(
        ...inspectWorkflowSource(readFileSync(file, 'utf8'), file, registered),
      );
    }
  }
  return { count, errors };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const { count, errors } = checkWorkflowSources();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else
    console.log(
      `Workflow localization source guard passed: ${count} files. This covers explicit static copy, registered helper prose and stable identities; runtime, fluent and device acceptance are separate.`,
    );
}

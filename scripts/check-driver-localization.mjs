import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
const ts = createRequire(
  new URL('../apps/driver/package.json', import.meta.url),
)('typescript');
const root = resolve(import.meta.dirname, '..');
const visibleAttributes = new Set([
  'title',
  'subtitle',
  'label',
  'placeholder',
  'accessibilityLabel',
  'accessibilityHint',
  'message',
  'description',
  'loadingText',
  'confirmText',
  'cancelText',
  'retryTitle',
  'secondaryTitle',
  'helperText',
  'hint',
  'emptyText',
  'statusBadge',
]);
const allowed =
  /^(?:English|हिन्दी|KG|kg|MT|km|m³|m|OTP|KYC|GPS|SOS|LR|GST|PDF|INR|N\/A|VT|Prayaan|D\d+|CON-|REF:|v\d+\.\d+)$/;
function owned(value) {
  return (
    /[A-Za-z]/.test(value) &&
    !allowed.test(value) &&
    !/^\d[\d\s./:-]*$/.test(value)
  );
}
export function untranslatedUiCopy(source, file = 'screen.tsx') {
  const parsed = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const findings = [];
  const report = (node, text) => {
    const value = text.replace(/\s+/g, ' ').trim();
    if (owned(value))
      findings.push({
        line:
          parsed.getLineAndCharacterOfPosition(node.getStart(parsed)).line + 1,
        text: value,
      });
  };
  function visit(node) {
    const reportNative = (value) => {
      if (ts.isStringLiteralLike(value)) report(value, value.text);
      else if (ts.isTemplateExpression(value)) {
        const parts = [
          value.head.text,
          ...value.templateSpans.map((span) => span.literal.text),
        ];
        if (parts.some(owned)) report(value, parts.join('{expression}'));
      }
    };
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(parsed) === 'Alert.alert'
    ) {
      for (const value of node.arguments.slice(0, 2)) reportNative(value);
      const buttons = node.arguments[2];
      if (buttons && ts.isArrayLiteralExpression(buttons))
        for (const button of buttons.elements)
          if (ts.isObjectLiteralExpression(button))
            for (const property of button.properties)
              if (
                ts.isPropertyAssignment(property) &&
                property.name.getText(parsed) === 'text'
              )
                reportNative(property.initializer);
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(parsed).endsWith('.shareAsync')
    ) {
      const options = node.arguments[1];
      if (options && ts.isObjectLiteralExpression(options))
        for (const property of options.properties)
          if (
            ts.isPropertyAssignment(property) &&
            property.name.getText(parsed) === 'dialogTitle'
          )
            reportNative(property.initializer);
    }
    if (
      ts.isCallExpression(node) &&
      ['driverCopy', 'driverLabel', 'driverError', 'driverStatus'].includes(
        node.expression.getText(parsed),
      )
    ) {
      if (
        (ts.isBinaryExpression(node.parent) &&
          [
            ts.SyntaxKind.EqualsEqualsToken,
            ts.SyntaxKind.EqualsEqualsEqualsToken,
            ts.SyntaxKind.ExclamationEqualsToken,
            ts.SyntaxKind.ExclamationEqualsEqualsToken,
          ].includes(node.parent.operatorToken.kind)) ||
        ts.isCaseClause(node.parent)
      ) {
        findings.push({
          line:
            parsed.getLineAndCharacterOfPosition(node.getStart(parsed)).line +
            1,
          text: 'Translation must not change machine-code comparisons',
        });
      }
      return;
    }
    if (ts.isJsxText(node)) report(node, node.text);
    if (ts.isJsxAttribute(node)) {
      if (!visibleAttributes.has(node.name.getText(parsed))) return;
      if (node.initializer && ts.isStringLiteral(node.initializer))
        report(node, node.initializer.text);
    }
    if (ts.isStringLiteralLike(node) && ts.isJsxExpression(node.parent))
      report(node, node.text);
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  return findings;
}
function files(directory, includeTs = false) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(directory, entry.name);
    return entry.isDirectory()
      ? files(full, includeTs)
      : (full.endsWith('.tsx') || (includeTs && full.endsWith('.ts'))) &&
          !full.includes('.test.')
        ? [full]
        : [];
  });
}
export function checkDriverLocalization() {
  const sources = [
    ...files(resolve(root, 'apps/driver/app')),
    ...files(resolve(root, 'apps/driver/src/components')),
    ...files(resolve(root, 'apps/driver/src/services'), true),
  ];
  const findings = sources.flatMap((file) =>
    untranslatedUiCopy(readFileSync(file, 'utf8'), file).map((row) => ({
      file: relative(root, file),
      ...row,
    })),
  );
  const catalogSource = ts.createSourceFile(
    'catalog.ts',
    readFileSync(resolve(root, 'apps/driver/src/i18n/catalog.ts'), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const catalog = new Set();
  function catalogKeys(node) {
    if (ts.isPropertyAssignment(node) && ts.isStringLiteral(node.name))
      catalog.add(node.name.text);
    ts.forEachChild(node, catalogKeys);
  }
  catalogKeys(catalogSource);
  const metadataFiles = [
    'src/constants/checklists.ts',
    'src/services/permissionService.ts',
    'src/repositories/local/MockLocalHelpRepository.ts',
  ];
  const metadataFields = new Set([
    'title',
    'description',
    'summary',
    'details',
    'purpose',
    'whyNeeded',
    'fallbackAdvice',
    'relatedRouteLabel',
    'categoryLabel',
  ]);
  for (const name of metadataFiles) {
    const file = resolve(root, 'apps/driver', name);
    const parsed = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    function inspect(node) {
      if (ts.isStringLiteralLike(node)) {
        for (let parent = node.parent; parent; parent = parent.parent) {
          if (ts.isPropertyAssignment(parent)) {
            if (
              metadataFields.has(parent.name.getText(parsed)) &&
              owned(node.text) &&
              !catalog.has(node.text)
            )
              findings.push({
                file: relative(root, file),
                line:
                  parsed.getLineAndCharacterOfPosition(node.getStart(parsed))
                    .line + 1,
                text: 'Unregistered metadata: ' + node.text,
              });
            break;
          }
          if (ts.isStatement(parent)) break;
        }
      }
      ts.forEachChild(node, inspect);
    }
    inspect(parsed);
  }
  function eventTemplates(file, variable, bodyKey) {
    const source = ts.createSourceFile(
      file,
      readFileSync(resolve(root, file), 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    let shape;
    function find(node) {
      if (
        ts.isVariableDeclaration(node) &&
        node.name.getText(source) === variable
      ) {
        let value = node.initializer;
        while (
          value &&
          (ts.isAsExpression(value) ||
            ts.isSatisfiesExpression(value) ||
            ts.isParenthesizedExpression(value))
        )
          value = value.expression;
        if (value && ts.isObjectLiteralExpression(value)) shape = value;
      }
      ts.forEachChild(node, find);
    }
    find(source);
    if (!shape) return null;
    const records = {};
    for (const entry of shape.properties) {
      if (
        !ts.isPropertyAssignment(entry) ||
        !ts.isObjectLiteralExpression(entry.initializer)
      )
        return null;
      const fields = {};
      for (const field of entry.initializer.properties)
        if (
          ts.isPropertyAssignment(field) &&
          ts.isStringLiteralLike(field.initializer)
        )
          fields[field.name.getText(source).replaceAll('"', '')] =
            field.initializer.text;
      if (
        typeof fields.title === 'string' &&
        typeof fields[bodyKey] === 'string'
      )
        records[entry.name.getText(source).replaceAll('"', '')] = {
          title: fields.title,
          body: fields[bodyKey],
        };
    }
    return records;
  }
  const server = eventTemplates('apps/api/src/worker.ts', 'content', 'message');
  const client = eventTemplates(
    'apps/driver/src/i18n/notificationCopy.ts',
    'notificationCopy',
    'body',
  );
  if (
    !server ||
    !client ||
    JSON.stringify(Object.fromEntries(Object.entries(server).sort())) !==
      JSON.stringify(Object.fromEntries(Object.entries(client).sort()))
  )
    findings.push({
      file: 'apps/driver/src/i18n/notificationCopy.ts',
      line: 1,
      text: 'System notification templates changed; review event-kind copy and Hindi coverage',
    });
  if (client)
    for (const entry of Object.values(client))
      for (const copy of Object.values(entry))
        if (!catalog.has(copy))
          findings.push({
            file: 'apps/driver/src/i18n/notificationCopy.ts',
            line: 1,
            text: 'Unregistered notification template',
          });
  const serverPoolVariants = eventTemplates(
    'apps/api/src/worker.ts',
    'poolRouteNotificationVariants',
    'message',
  );
  const clientPoolVariants = eventTemplates(
    'apps/driver/src/i18n/notificationCopy.ts',
    'poolRouteNotificationVariants',
    'body',
  );
  if (
    !serverPoolVariants ||
    !clientPoolVariants ||
    JSON.stringify(serverPoolVariants) !== JSON.stringify(clientPoolVariants)
  )
    findings.push({
      file: 'apps/driver/src/i18n/notificationCopy.ts',
      line: 1,
      text: 'Pooling notification variants must match server copy',
    });
  for (const entry of Object.values(clientPoolVariants ?? {}))
    for (const text of Object.values(entry))
      if (!catalog.has(text))
        findings.push({
          file: 'apps/driver/src/i18n/notificationCopy.ts',
          line: 1,
          text: 'Unregistered pooling notification template',
        });
  return {
    sources: sources.length,
    metadataSources: metadataFiles.length,
    findings,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const result = checkDriverLocalization();
  for (const row of result.findings)
    console.error(
      `${row.file}:${row.line}: untranslated app copy: ${row.text}`,
    );
  if (result.findings.length) process.exitCode = 1;
  else
    console.log(
      `Driver localization guard passed for ${result.sources} route/component/service sources.`,
    );
}

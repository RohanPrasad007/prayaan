import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const ts = createRequire(
  new URL('../apps/driver/package.json', import.meta.url),
)('typescript');
const root = resolve(import.meta.dirname, '..');
const visibleFields = new Set([
  'title',
  'subtitle',
  'label',
  'placeholder',
  'aria-label',
  'aria-description',
  'alt',
  'accessibilityLabel',
  'accessibilityHint',
  'message',
  'description',
  'helperText',
  'emptyText',
  'loadingText',
  'confirmText',
  'cancelText',
  'text',
  'subject',
  'body',
  'html',
  'eyebrow',
  'caption',
  'legend',
  'submitLabel',
  'successText',
  'errorText',
  'emptyTitle',
  'emptyDescription',
  'actionLabel',
  'badgeText',
  'retryLabel',
  'confirmLabel',
  'cancelLabel',
  'loadingLabel',
  'emptyMessage',
  'searchLabel',
  'allLabel',
  'detail',
  'ready',
  'link',
]);
const translators = new Set([
  't',
  'translate',
  'driverCopy',
  'driverLabel',
  'driverError',
  'driverStatus',
  'translateDriverCopy',
  'getDriverMessages',
  'vt',
  'queueText',
  'verificationText',
]);
const displayCalls =
  /^(?:alert|confirm|prompt|toast|toast\.(?:success|error|info|warning|message)|Alert\.alert|setError|setMessage|setSuccess|setNotice)$/;
const excluded =
  /(?:^|\/)(?:__tests__|__mocks__|testing|generated)(?:\/|$)|\.(?:test|spec|stories)\.[cm]?[jt]sx?$/;

function humanCopy(value) {
  return (
    /\p{L}/u.test(value) &&
    !/^(?:https?:\/\/\S+|[./@][\w./:@-]+)$/.test(value.trim())
  );
}

/** Candidates for human review, not a translation-coverage certification. */
export function inspectLocalizationSource(
  source,
  filename = 'view.tsx',
  { strict = false, catalogue = false, translatedCalls = [] } = {},
) {
  const parsed = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true,
    filename.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const findings = [];
  const seen = new Set();
  const resolving = new Set();
  const translated = new Set([...translators, ...translatedCalls]);
  function binding(name, node, value) {
    if (ts.isIdentifier(node))
      return node.text === name ? { value } : undefined;
    for (const child of node.elements ?? []) {
      if (ts.isOmittedExpression(child)) continue;
      const found = binding(name, child.name, child.initializer);
      if (found) return found;
    }
  }
  function initializer(identifier) {
    const name = identifier.text;
    for (let scope = identifier.parent; scope; scope = scope.parent) {
      if (ts.isBlock(scope) || ts.isSourceFile(scope)) {
        for (const statement of scope.statements) {
          if (!ts.isVariableStatement(statement)) continue;
          for (const declaration of statement.declarationList.declarations) {
            if (
              ts.isArrayBindingPattern(declaration.name) &&
              declaration.initializer &&
              ts.isCallExpression(declaration.initializer) &&
              declaration.initializer.expression.getText(parsed) ===
                'useState' &&
              declaration.name.elements[0]?.name?.getText(parsed) === name
            )
              return declaration.initializer.arguments[0];
            const found = binding(
              name,
              declaration.name,
              declaration.initializer,
            );
            if (found) return found.value;
          }
        }
      }
      if (ts.isFunctionLike(scope)) {
        for (const parameter of scope.parameters) {
          const found = binding(name, parameter.name, parameter.initializer);
          if (found) {
            if (found.value) return found.value;
            const call = scope.parent;
            if (
              ts.isIdentifier(parameter.name) &&
              scope.parameters[0] === parameter &&
              ts.isCallExpression(call) &&
              ts.isPropertyAccessExpression(call.expression) &&
              call.expression.name.text === 'map'
            )
              return call.expression.expression;
            return;
          }
        }
      }
    }
  }
  const add = (node, text, kind) => {
    const normalized = text.replace(/\s+/g, ' ').trim();
    if (!humanCopy(normalized)) return;
    const position = node.getStart(parsed);
    if (seen.has(position)) return;
    seen.add(position);
    const { line, character } = parsed.getLineAndCharacterOfPosition(position);
    findings.push({
      line: line + 1,
      column: character + 1,
      kind,
      text: normalized,
    });
  };
  const presentationStrings = (node, kind) => {
    if (strict && ts.isIdentifier(node)) {
      const value = initializer(node);
      if (value && !resolving.has(value)) {
        resolving.add(value);
        presentationStrings(value, kind);
        resolving.delete(value);
      }
      return;
    }
    if (
      ts.isCallExpression(node) &&
      translated.has(node.expression.getText(parsed))
    )
      return;
    if (ts.isStringLiteralLike(node)) add(node, node.text, kind);
    else if (ts.isTemplateExpression(node)) {
      const parts = [
        node.head.text,
        ...node.templateSpans.map((span) => span.literal.text),
      ];
      if (parts.some((part) => /\p{L}/u.test(part)))
        add(node, parts.join('{expression}'), kind);
      // Interpolated business values remain opaque, never translation keys.
    } else if (ts.isConditionalExpression(node)) {
      presentationStrings(node.whenTrue, kind);
      presentationStrings(node.whenFalse, kind);
    } else if (ts.isBinaryExpression(node)) {
      if (
        strict &&
        [
          ts.SyntaxKind.EqualsEqualsEqualsToken,
          ts.SyntaxKind.ExclamationEqualsEqualsToken,
          ts.SyntaxKind.EqualsEqualsToken,
          ts.SyntaxKind.ExclamationEqualsToken,
          ts.SyntaxKind.LessThanToken,
          ts.SyntaxKind.LessThanEqualsToken,
          ts.SyntaxKind.GreaterThanToken,
          ts.SyntaxKind.GreaterThanEqualsToken,
        ].includes(node.operatorToken.kind)
      )
        return;
      if (
        strict &&
        node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
      ) {
        presentationStrings(node.right, kind);
        return;
      }
      presentationStrings(node.left, kind);
      presentationStrings(node.right, kind);
    } else if (
      ts.isParenthesizedExpression(node) ||
      (strict && (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)))
    )
      presentationStrings(node.expression, kind);
    else if (strict && ts.isCallExpression(node)) {
      for (const argument of node.arguments)
        presentationStrings(argument, kind);
    } else if (strict && ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) presentationStrings(element, kind);
    } else if (strict && ts.isArrowFunction(node) && !ts.isBlock(node.body))
      presentationStrings(node.body, kind);
  };
  function visit(node) {
    // Exempt only declared top-level locale data, never helpers/JSX in its file.
    if (
      strict &&
      catalogue &&
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      ['en', 'hi', 'kn'].includes(node.name.text) &&
      node.parent?.parent?.parent === parsed &&
      node.initializer
    ) {
      let data = node.initializer;
      while (
        ts.isAsExpression(data) ||
        ts.isSatisfiesExpression(data) ||
        ts.isParenthesizedExpression(data)
      )
        data = data.expression;
      if (ts.isObjectLiteralExpression(data)) return;
    }
    if (
      ts.isCallExpression(node) &&
      translated.has(node.expression.getText(parsed))
    )
      return;
    if (ts.isJsxText(node)) add(node, node.text, 'jsx');
    if (ts.isJsxAttribute(node)) {
      if (visibleFields.has(node.name.getText(parsed)) && node.initializer) {
        const value = ts.isJsxExpression(node.initializer)
          ? node.initializer.expression
          : node.initializer;
        if (value) presentationStrings(value, 'attribute');
      }
      if (
        strict &&
        node.initializer &&
        ts.isJsxExpression(node.initializer) &&
        node.initializer.expression
      )
        visit(node.initializer.expression);
      return;
    }
    if (ts.isJsxExpression(node) && node.expression)
      presentationStrings(node.expression, 'expression');
    if (
      strict &&
      ts.isReturnStatement(node) &&
      node.expression &&
      !ts.isCallExpression(node.expression) &&
      !ts.isArrowFunction(node.expression)
    )
      presentationStrings(node.expression, 'return');
    if (ts.isPropertyAssignment(node)) {
      const name = ts.isStringLiteralLike(node.name)
        ? node.name.text
        : node.name.getText(parsed);
      if (visibleFields.has(name))
        presentationStrings(node.initializer, 'metadata');
    }
    if (
      ts.isCallExpression(node) &&
      displayCalls.test(node.expression.getText(parsed))
    )
      for (const argument of node.arguments)
        presentationStrings(argument, 'notice');
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  return findings.sort((a, b) => a.line - b.line || a.column - b.column);
}

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const file = resolve(directory, entry.name);
      const name = relative(root, file).replaceAll('\\', '/');
      if (excluded.test(name)) return [];
      return entry.isDirectory()
        ? walk(file)
        : /\.[jt]sx?$/.test(entry.name)
          ? [file]
          : [];
    })
    .sort();
}

export function collectLocalizationInventory({
  surfaces = [
    'apps/vendor-web/src',
    'apps/fleet-owner/src',
    'apps/admin-web/src',
    'apps/driver/app',
    'apps/driver/src',
    'apps/api/src',
    'packages/ui/src',
  ],
  inspect = inspectLocalizationSource,
} = {}) {
  return surfaces.map((surface) => {
    const files = walk(resolve(root, surface)).map((file) => {
      const name = relative(root, file).replaceAll('\\', '/');
      const catalog = /\/i18n\//.test(name);
      return {
        file: name,
        route:
          /\/app\/(?:.*\/)?(?:page|route)\.[jt]sx?$/.test(name) ||
          /^apps\/driver\/app\/.*\.[jt]sx?$/.test(name),
        catalog,
        candidates:
          catalog && inspect === inspectLocalizationSource
            ? []
            : inspect(readFileSync(file, 'utf8'), name),
      };
    });
    return {
      surface,
      files,
      routes: files.filter((file) => file.route).length,
      candidates: files.reduce(
        (total, file) => total + file.candidates.length,
        0,
      ),
    };
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const inventory = collectLocalizationInventory();
  if (process.argv.includes('--json'))
    process.stdout.write(
      JSON.stringify(
        { classification: 'unreviewed-static-copy-candidates', inventory },
        null,
        2,
      ) + '\n',
    );
  else
    for (const entry of inventory)
      console.log(
        `${entry.surface}: ${entry.files.length} files, ${entry.routes} route modules, ${entry.candidates} static copy candidates`,
      );
}

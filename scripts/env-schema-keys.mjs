import { createRequire } from 'node:module';

// Use the API workspace's declared compiler dependency, not accidental root hoisting.
const ts = createRequire(new URL('../apps/api/package.json', import.meta.url))(
  'typescript',
);

// Static inspection only: never import the API config or load private env files.
export function apiSchemaKeys(source) {
  const file = ts.createSourceFile('config.ts', source, ts.ScriptTarget.Latest);
  if (file.parseDiagnostics.length) return null;
  function objectShape(expression) {
    if (!expression || !ts.isCallExpression(expression)) return null;
    const call = expression.expression;
    if (!ts.isPropertyAccessExpression(call)) return null;
    if (
      call.name.text === 'object' &&
      ts.isIdentifier(call.expression) &&
      call.expression.text === 'z' &&
      expression.arguments[0] &&
      ts.isObjectLiteralExpression(expression.arguments[0])
    )
      return expression.arguments[0];
    return objectShape(call.expression);
  }
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (
        !ts.isIdentifier(declaration.name) ||
        !['configSchema', 'schema'].includes(declaration.name.text)
      )
        continue;
      const shape = objectShape(declaration.initializer);
      if (!shape) return null;
      const keys = [];
      for (const property of shape.properties) {
        if (
          !ts.isPropertyAssignment(property) ||
          !ts.isIdentifier(property.name) ||
          !/^[A-Z][A-Z0-9_]*$/.test(property.name.text)
        )
          return null; // Unknown/computed/spread configuration must fail closed.
        keys.push(property.name.text);
      }
      return keys.length ? new Set(keys) : null;
    }
  }
  return null;
}

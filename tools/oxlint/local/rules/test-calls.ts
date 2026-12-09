import type { ESTree } from "@oxlint/plugins";

// The name a call's callee ends in: `setTimeout` for `setTimeout(…)` and
// `window.setTimeout(…)`, `getByRole` for `screen.getByRole(…)`.
export function calleeName(call: ESTree.CallExpression): string | undefined {
  const { callee } = call;

  if (callee.type === "Identifier") {
    return callee.name;
  }

  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier"
  ) {
    return callee.property.name;
  }

  return undefined;
}

// The identifier a callee chain starts from: `test` for `test(…)`,
// `test.each(rows)(…)` and `it.concurrent(…)`.
export function calleeRoot(call: ESTree.CallExpression): string | undefined {
  let node: ESTree.Node = call.callee;

  while (node.type === "MemberExpression" || node.type === "CallExpression") {
    node = node.type === "MemberExpression" ? node.object : node.callee;
  }

  return node.type === "Identifier" ? node.name : undefined;
}

export function isFunction(node: ESTree.Node): boolean {
  return node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression";
}

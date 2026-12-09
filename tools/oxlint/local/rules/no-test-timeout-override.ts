import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { calleeName, calleeRoot, isFunction } from "./test-calls.ts";

// Test and hook functions of vitest, bun:test and Playwright.
const TEST_FUNCTIONS: ReadonlySet<string> = new Set([
  "test",
  "it",
  "describe",
  "suite",
  "beforeAll",
  "beforeEach",
  "afterAll",
  "afterEach",
]);

function hasTimeoutKey(node: ESTree.Node): boolean {
  return (
    node.type === "ObjectExpression" &&
    node.properties.some(
      (property) =>
        property.type === "Property" &&
        property.key.type === "Identifier" &&
        /^(timeout|testTimeout|hookTimeout)$/.test(property.key.name),
    )
  );
}

// `test(name, fn, 30_000)`, `beforeAll(fn, 30_000)`, `test(name, { timeout }, fn)`.
function overridesInCall(call: ESTree.CallExpression): boolean {
  const fn = call.arguments.findIndex((argument) => isFunction(argument));

  if (fn === -1) {
    return false;
  }

  return (
    call.arguments.length > fn + 1 ||
    call.arguments.slice(0, fn).some((argument) => hasTimeoutKey(argument))
  );
}

// `vi.setConfig({ testTimeout })`, bun's `setDefaultTimeout(n)`, `jest.setTimeout(n)`,
// Playwright's `test.setTimeout(n)`.
function setsDefault(call: ESTree.CallExpression): boolean {
  const name = calleeName(call);
  const root = calleeRoot(call);

  if (name === "setDefaultTimeout") {
    return true;
  }

  if (name === "setConfig" && root === "vi") {
    return call.arguments.some((argument) => hasTimeoutKey(argument));
  }

  return (
    name === "setTimeout" &&
    call.callee.type === "MemberExpression" &&
    (root === "jest" || root === "test")
  );
}

/** A test, suite or hook keeps the runner's timeout: a longer one hides a slow or hanging test. */
export const noTestTimeoutOverrideRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow per-test, per-suite and per-file timeout overrides in tests." },
    messages: {
      override:
        "Don't raise a test's timeout: find what it waits on and make that fast, or awaited (a fake clock, a resolved promise). If the work really is slow, disable this line with the reason.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(call) {
        const root = calleeRoot(call);
        const isTest = root !== undefined && TEST_FUNCTIONS.has(root) && overridesInCall(call);

        if (isTest || setsDefault(call)) {
          context.report({ node: call, messageId: "override" });
        }
      },
    };
  },
});

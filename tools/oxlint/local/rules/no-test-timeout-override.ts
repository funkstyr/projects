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

const HOOKS: ReadonlySet<string> = new Set(["beforeAll", "beforeEach", "afterAll", "afterEach"]);

// Where a call's callback sits: the first inline function, or else where the runner takes it
// (`beforeAll(setup)`, `it(name, run)`, `test(name, options, run)`), so a callback passed by
// name can't hide a timeout after it.
function callbackIndex(call: ESTree.CallExpression, root: string): number {
  const inline = call.arguments.findIndex((argument) => isFunction(argument));

  if (inline !== -1) {
    return inline;
  }

  if (HOOKS.has(root)) {
    return 0;
  }

  return call.arguments[1]?.type === "ObjectExpression" ? 2 : 1;
}

// `test(name, fn, 30_000)`, `beforeAll(fn, 30_000)`, `test(name, { timeout }, fn)`.
function overridesInCall(call: ESTree.CallExpression, root: string): boolean {
  const fn = callbackIndex(call, root);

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
        "Don't raise a test's timeout: find what it waits on and make that fast, or awaited (a fake clock, a resolved promise). If the work really is slow, use a named cause (apps/server: `slowIt` / `slowBeforeAll` in test-bun/slow-test.ts), or disable this line with the reason (it counts against lint-suppression-budget.json).",
    },
  },
  createOnce(context) {
    return {
      CallExpression(call) {
        const root = calleeRoot(call);

        const isTest =
          root !== undefined && TEST_FUNCTIONS.has(root) && overridesInCall(call, root);

        if (isTest || setsDefault(call)) {
          context.report({ node: call, messageId: "override" });
        }
      },
    };
  },
});

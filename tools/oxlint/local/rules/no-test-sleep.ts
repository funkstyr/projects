import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { calleeName, calleeRoot, isFunction } from "./test-calls.ts";

const SLEEPS: ReadonlySet<string> = new Set(["sleep", "sleepSync"]);

const TIMER_GLOBALS: ReadonlySet<string> = new Set(["window", "globalThis", "self"]);

function isSetTimeout(call: ESTree.CallExpression): boolean {
  if (call.callee.type === "Identifier") {
    return call.callee.name === "setTimeout";
  }

  const root = calleeRoot(call);

  return calleeName(call) === "setTimeout" && root !== undefined && TIMER_GLOBALS.has(root);
}

// The executor `(resolve) => …` of the nearest enclosing `new Promise(…)`.
function promiseExecutor(node: ESTree.Node): ESTree.Node | undefined {
  for (let current: ESTree.Node | null = node.parent; current; current = current.parent) {
    const outer = current.parent;

    if (
      isFunction(current) &&
      outer?.type === "NewExpression" &&
      outer.callee.type === "Identifier" &&
      outer.callee.name === "Promise" &&
      outer.arguments[0] === current
    ) {
      return current;
    }
  }

  return undefined;
}

function resolveName(executor: ESTree.Node): string | undefined {
  if (executor.type !== "ArrowFunctionExpression" && executor.type !== "FunctionExpression") {
    return undefined;
  }

  const first = executor.params[0];

  return first?.type === "Identifier" ? first.name : undefined;
}

/** A test waits for a condition, never for a fixed time: a sleep is too short on a busy runner and wasted elsewhere. */
export const noTestSleepRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow sleeps (a promise resolved by a timer, Bun.sleep, waitForTimeout) in tests.",
    },
    messages: {
      sleep:
        "Don't sleep in a test: await the thing itself, poll for it (`vi.waitFor`, `expect.poll`), or drive a fake clock. If the wait is the behaviour under test, disable this line with the reason.",
    },
  },
  createOnce(context) {
    return {
      ImportDeclaration(declaration) {
        if (/^(node:)?timers\/promises$/.test(declaration.source.value)) {
          context.report({ node: declaration, messageId: "sleep" });
        }
      },
      CallExpression(call) {
        const name = calleeName(call);

        const isSleep =
          (calleeRoot(call) === "Bun" && name !== undefined && SLEEPS.has(name)) ||
          name === "waitForTimeout";

        if (isSleep) {
          context.report({ node: call, messageId: "sleep" });

          return;
        }

        // A zero (or missing) delay yields to the event loop once: an ordering step, not a wait for time.
        const delay = call.arguments[1];
        const yieldsOnce = delay === undefined || (delay.type === "Literal" && delay.value === 0);

        if (!isSetTimeout(call) || yieldsOnce) {
          return;
        }

        const executor = promiseExecutor(call);
        const resolve = executor ? resolveName(executor) : undefined;
        const callback = call.arguments[0];

        if (resolve === undefined || callback === undefined) {
          return;
        }

        const resolvesDirectly = callback.type === "Identifier" && callback.name === resolve;

        const resolvesInside =
          isFunction(callback) &&
          new RegExp(`\\b${resolve}\\s*\\(`).test(context.sourceCode.getText(callback));

        if (resolvesDirectly || resolvesInside) {
          context.report({ node: call, messageId: "sleep" });
        }
      },
    };
  },
});

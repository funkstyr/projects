import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

// better-auth calls that only read: no cookie changes to forward.
const READS: ReadonlySet<string> = new Set(["getSession", "listSessions"]);

// The API's session wrappers (packages/api/src/lib): each asks better-auth for `returnHeaders`
// and forwards its Set-Cookie. packages/api's session-wrappers test holds every one of them to it.
const WRAPPER = /(?:KeepingSession|KeepingCookies|ClearingSession)$/;

// `auth.api.<name>(…)`'s name, or undefined for any other call.
function authApiMethod(call: ESTree.CallExpression): string | undefined {
  const { callee } = call;

  if (
    callee.type !== "MemberExpression" ||
    callee.computed ||
    callee.property.type !== "Identifier"
  ) {
    return undefined;
  }

  const api = callee.object;

  const isAuthApi =
    api.type === "MemberExpression" &&
    !api.computed &&
    api.object.type === "Identifier" &&
    api.object.name === "auth" &&
    api.property.type === "Identifier" &&
    api.property.name === "api";

  return isAuthApi ? callee.property.name : undefined;
}

// Whether `call` is the body of an arrow handed to a session wrapper: as an argument, or as a
// property of an object argument (`{ revoke: (r) => auth.api.revokeSession(r) }`).
function passedToWrapper(call: ESTree.CallExpression): boolean {
  const arrow = call.parent;

  if (arrow.type !== "ArrowFunctionExpression" || arrow.body !== call) {
    return false;
  }

  const argument = arrow.parent.type === "Property" ? arrow.parent.parent : arrow;
  const wrapper = argument.parent;

  return (
    wrapper.type === "CallExpression" &&
    wrapper.callee.type === "Identifier" &&
    WRAPPER.test(wrapper.callee.name)
  );
}

/** A better-auth mutation goes through a session wrapper, so its Set-Cookie reaches the browser. */
export const authMutationThroughWrapperRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require better-auth mutations (`auth.api.*` other than reads) to be made by a session wrapper that forwards Set-Cookie.",
    },
    messages: {
      direct:
        "`auth.api.{{method}}` can change cookies: pass `(request) => auth.api.{{method}}(request)` to a wrapper in packages/api/src/lib named …KeepingSession / …KeepingCookies / …ClearingSession, which asks for returnHeaders and forwards Set-Cookie (#178, #199, #217).",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        const method = authApiMethod(node);

        if (method !== undefined && !READS.has(method) && !passedToWrapper(node)) {
          context.report({ node, messageId: "direct", data: { method } });
        }
      },
    };
  },
});

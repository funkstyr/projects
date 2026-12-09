import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { calleeName } from "./test-calls.ts";

// Testing Library queries that throw when nothing matches (its eight query suffixes).
const THROWING_QUERY =
  /^(get|find)(All)?By(Role|LabelText|PlaceholderText|Text|DisplayValue|AltText|Title|TestId)$/;

// Truthiness matchers, by whether they pass for any element (`present`) or for none.
const PRESENT: ReadonlySet<string> = new Set(["toBeTruthy", "toBeDefined"]);

const ABSENT: ReadonlySet<string> = new Set(["toBeFalsy", "toBeNull", "toBeUndefined"]);

function throwingQuery(argument: ESTree.Node | undefined): ESTree.Node | undefined {
  const query = argument?.type === "AwaitExpression" ? argument.argument : argument;

  if (query?.type !== "CallExpression") {
    return undefined;
  }

  const name = calleeName(query);

  return name !== undefined && THROWING_QUERY.test(name) ? argument : undefined;
}

// `.toBeTruthy` / `.not.toBeNull`: the matcher name and whether it's negated.
function matcherOf(
  expectCall: ESTree.CallExpression,
): { name: string; node: ESTree.Node; negated: boolean } | undefined {
  const first = expectCall.parent;

  if (first.type !== "MemberExpression" || first.computed || first.property.type !== "Identifier") {
    return undefined;
  }

  const negated = first.property.name === "not";
  const member = negated ? first.parent : first;

  if (
    member.type !== "MemberExpression" ||
    member.computed ||
    member.property.type !== "Identifier"
  ) {
    return undefined;
  }

  const call = member.parent;

  if (call.type !== "CallExpression" || call.callee !== member) {
    return undefined;
  }

  return { name: member.property.name, node: call, negated };
}

/** A `getBy*` query throws when nothing matches, so a truthiness matcher on it can never fail (or never pass). */
export const noGetByTruthinessRule = defineRule({
  meta: {
    type: "problem",
    fixable: "code",
    docs: {
      description: "Disallow truthiness matchers on Testing Library getBy*/findBy* results.",
    },
    messages: {
      cannotFail:
        "`{{query}}` throws when nothing matches, so this assertion can't fail: call the query on its own.",
      cannotPass:
        "`{{query}}` throws when nothing matches, so this assertion can't pass: use the queryBy* form to check absence.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(call) {
        if (call.callee.type !== "Identifier" || call.callee.name !== "expect") {
          return;
        }

        const query = throwingQuery(call.arguments[0]);
        const matcher = query ? matcherOf(call) : undefined;

        if (query === undefined || matcher === undefined) {
          return;
        }

        const present = matcher.negated ? ABSENT.has(matcher.name) : PRESENT.has(matcher.name);
        const absent = matcher.negated ? PRESENT.has(matcher.name) : ABSENT.has(matcher.name);
        const queryText = context.sourceCode.getText(query);
        const data = { query: queryText.replace(/\(.*$/s, "") };

        if (present) {
          context.report({
            node: matcher.node,
            messageId: "cannotFail",
            data,
            fix: (fixer) => fixer.replaceText(matcher.node, queryText),
          });
        } else if (absent) {
          context.report({ node: matcher.node, messageId: "cannotPass", data });
        }
      },
    };
  },
});

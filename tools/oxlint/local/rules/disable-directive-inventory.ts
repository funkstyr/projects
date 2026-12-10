import { defineRule } from "@oxlint/plugins";

import { disabledRules } from "./disable-directive.ts";

/**
 * Reports every lint-disable comment with the rules it turns off. Off in the repo's config:
 * `scripts/lint-suppression-budget.ts` turns it on alone to count suppressions per rule, so
 * the count reads real comments (as oxlint parses them), never directive text in a string.
 */
export const disableDirectiveInventoryRule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "List every eslint/oxlint disable comment and the rules it turns off." },
    messages: { directive: "disables {{rules}}" },
  },
  createOnce(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const rules = disabledRules(comment.value);

          if (rules !== undefined) {
            context.report({
              loc: comment.loc,
              messageId: "directive",
              data: { rules: rules.join(",") },
            });
          }
        }
      },
    };
  },
});

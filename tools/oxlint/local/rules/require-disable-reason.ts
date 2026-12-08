import { defineRule } from "@oxlint/plugins";

import { lacksReason } from "./disable-directive.ts";

/** Every lint-disable comment says why: `// oxlint-disable-next-line <rule> -- <reason>`. */
export const requireDisableReasonRule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Require a ` -- <reason>` on every eslint/oxlint disable comment." },
    messages: {
      missingReason:
        "Say why the rule is off here: end the directive with ` -- <reason>`, so a reviewer can tell whether it still applies.",
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (lacksReason(comment.value)) {
            context.report({ loc: comment.loc, messageId: "missingReason" });
          }
        }
      },
    };
  },
});

import { eslintCompatPlugin } from "@oxlint/plugins";

import { requireDisableReasonRule } from "./rules/require-disable-reason.ts";

/** This repo's own Oxlint rules (anti-slop stays a byte-identical vendored copy). */
const localPlugin = eslintCompatPlugin({
  meta: { name: "local" },
  rules: {
    "require-disable-reason": requireDisableReasonRule,
  },
});

export default localPlugin;

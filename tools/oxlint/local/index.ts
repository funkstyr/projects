import { eslintCompatPlugin } from "@oxlint/plugins";

import { authMutationThroughWrapperRule } from "./rules/auth-mutation-through-wrapper.ts";
import { disableDirectiveInventoryRule } from "./rules/disable-directive-inventory.ts";
import { noGetByTruthinessRule } from "./rules/no-get-by-truthiness.ts";
import { noTestSleepRule } from "./rules/no-test-sleep.ts";
import { noTestTimeoutOverrideRule } from "./rules/no-test-timeout-override.ts";
import { requireDisableReasonRule } from "./rules/require-disable-reason.ts";

/** This repo's own Oxlint rules (anti-slop stays a byte-identical vendored copy). */
const localPlugin = eslintCompatPlugin({
  meta: { name: "local" },
  rules: {
    "auth-mutation-through-wrapper": authMutationThroughWrapperRule,
    "disable-directive-inventory": disableDirectiveInventoryRule,
    "no-get-by-truthiness": noGetByTruthinessRule,
    "no-test-sleep": noTestSleepRule,
    "no-test-timeout-override": noTestTimeoutOverrideRule,
    "require-disable-reason": requireDisableReasonRule,
  },
});

export default localPlugin;

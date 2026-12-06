import { mergeConfig } from "vitest/config";

import { uiAppPreset } from "@projects/config/vitest";

// test-setup.ts runs after the preset's own setup files (mergeConfig appends arrays).
export default mergeConfig(uiAppPreset(), { test: { setupFiles: ["./src/test-setup.ts"] } });

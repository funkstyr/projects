import { mergeConfig } from "vitest/config";

import { uiPreset } from "@projects/config/vitest";

// One jsdom per worker, not one per test file (see browserPreset). test/setup.ts runs after the
// preset's setup files (mergeConfig appends arrays) and cleans up after every test in every file.
export default mergeConfig(uiPreset({ isolate: false }), {
  test: { setupFiles: ["./src/test/setup.ts"] },
});

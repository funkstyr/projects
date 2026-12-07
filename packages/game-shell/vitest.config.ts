import { uiPreset } from "@projects/config/vitest";

// One jsdom per worker, not one per test file (see browserPreset).
export default uiPreset({ isolate: false });

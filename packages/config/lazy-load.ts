import { vi } from "vitest";

// How long a test waits for a lazily loaded module (a popup, the toaster, the agent bridge).
// Its first `import()` builds a fresh module graph, which takes well over Testing Library's
// 1 s default under coverage instrumentation on a busy runner. vitest-setup-ui-sdk raises
// `findBy*` and `waitFor` to it; fake-timer tests, which need `vi.waitFor`, use `waitForLazy`.
export const LAZY_LOAD_TIMEOUT_MS = 4000;

/** `vi.waitFor` with the lazy-load timeout: it polls on real timers, so fake ones still advance. */
export function waitForLazy<T>(check: () => T | Promise<T>): Promise<T> {
  return vi.waitFor(check, { timeout: LAZY_LOAD_TIMEOUT_MS });
}

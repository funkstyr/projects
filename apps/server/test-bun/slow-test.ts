import { beforeAll, it } from "bun:test";

// Why an integration test here runs past bun's 5s default, and the limit each cause gets. A
// test names its cause, so the limit and the reason travel together and no call site needs a
// lint-disable comment (`local/no-test-timeout-override`). Add a cause only for work that is
// slow by nature; a test that waits on a timer or a hang wants fixing, not a cause.
const SLOW_CAUSES = {
  // Each sign-up, sign-in and password change hashes a password (~1s apiece on a loaded runner).
  passwordHashing: 20_000,
  // Migrations on a fresh database plus a cold import of the whole server.
  serverStartup: 30_000,
} as const;

export type SlowCause = keyof typeof SLOW_CAUSES;

/* oxlint-disable local/no-test-timeout-override -- the sanctioned place apps/server's integration tests get a longer limit: each caller names its cause in SLOW_CAUSES */

export function slowIt(cause: SlowCause, name: string, fn: () => Promise<void>): void {
  it(name, fn, SLOW_CAUSES[cause]);
}

export function slowBeforeAll(cause: SlowCause, fn: () => Promise<void>): void {
  beforeAll(fn, SLOW_CAUSES[cause]);
}

/* oxlint-enable local/no-test-timeout-override */

import { resolve } from "node:path";

/**
 * The SQLite database one vitest run uses: its own folder under `.vitest-tmp/`, named after the
 * process that loads the config and runs the global setup (one process, so both agree). Runs
 * started at once (`bun flake-gate`'s repeats, two terminals) no longer delete each other's.
 */
export const testDbDir = resolve(import.meta.dirname, "../../.vitest-tmp", String(process.pid));

export const testDbFile = resolve(testDbDir, "test.db");

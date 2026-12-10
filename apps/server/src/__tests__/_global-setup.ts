import { createClient } from "@libsql/client";
import { mkdirSync, rmSync } from "node:fs";

import { applyMigrations } from "@projects/db/test-migrate";

import { testDbDir, testDbFile } from "./_test-db";

export async function setup(): Promise<void> {
  // A fresh database for this run only: another run's folder is left alone.
  rmSync(testDbDir, { recursive: true, force: true });
  mkdirSync(testDbDir, { recursive: true });

  const client = createClient({ url: `file:${testDbFile}` });
  await applyMigrations(client);
  client.close();
}

export async function teardown(): Promise<void> {
  rmSync(testDbDir, { recursive: true, force: true });
}

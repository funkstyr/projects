import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PLUGIN = join(import.meta.dir, "../index.ts");

// The repo's pinned oxlint, not whatever `bunx` would fetch.
const OXLINT = join(import.meta.dir, "../../../../node_modules/.bin/oxlint");
const dir = mkdtempSync(join(tmpdir(), "auth-mutation-"));

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

const FIXTURE = [
  "declare const auth: any, headers: Headers, body: object, rest: any;",
  "declare function updateProfileKeepingSession(...args: any[]): void;",
  "declare function revokeSessionKeepingCookies(...args: any[]): void;",
  "declare function somethingElse(...args: any[]): void;",
  "auth.api.getSession({ headers });",
  "updateProfileKeepingSession((request: any) => auth.api.updateUser(request), rest);",
  "revokeSessionKeepingCookies({ list: () => auth.api.listSessions({ headers }), revoke: (r: any) => auth.api.revokeSession(r) }, rest);",
  "auth.api.updateUser({ body, headers });",
  "somethingElse((request: any) => auth.api.deleteUser(request));",
  "",
].join("\n");

test("oxlint refuses a better-auth mutation that no session wrapper makes", () => {
  writeFileSync(
    join(dir, ".oxlintrc.json"),
    JSON.stringify({
      jsPlugins: [{ name: "local", specifier: PLUGIN }],
      categories: { correctness: "off" },
      rules: { "local/auth-mutation-through-wrapper": "error" },
    }),
  );
  writeFileSync(join(dir, "router.ts"), FIXTURE);

  const proc = Bun.spawnSync([OXLINT, "-c", ".oxlintrc.json", "router.ts"], { cwd: dir });
  const out = proc.stdout.toString();
  const lines = [...out.matchAll(/router\.ts:(\d+):/g)].map((match) => Number(match[1]));

  expect(proc.exitCode).toBe(1);
  expect(out).toContain("local(auth-mutation-through-wrapper)");
  expect(lines).toEqual([8, 9]);
});

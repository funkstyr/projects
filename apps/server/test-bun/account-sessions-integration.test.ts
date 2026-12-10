// Integration test for `account.revokeSession`, `account.revokeOtherSessions`
// and `account.deleteAccount`: better-auth answers each with cookies (a
// rewritten cookie cache, or every session cookie expired), and they must
// reach the browser.
// Runs under Bun's native test runner alongside `ws-integration.test.ts`,
// for the same reasons (Bun.serve contract, better-auth cookie sessions).
//
// Run with: bun --filter server test:bun

import { createClient } from "@libsql/client";
import { betterAuth } from "better-auth";
import { afterAll, beforeAll, describe, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  revokeOtherSessionsKeepingCookies,
  revokeSessionKeepingCookies,
} from "@projects/api/lib/revoke-sessions";
import { applyMigrations } from "@projects/db/test-migrate";

import { cookieHeader, password, signUp, storeCookies } from "./account-device";
import { freePort } from "./free-port";
import { slowBeforeAll, slowIt } from "./slow-test";

const TEST_PORT = await freePort();
const BASE_URL = `http://localhost:${TEST_PORT}`;

// Its own directory per run: the flake gate runs copies of this file at once.
const tmpDir = mkdtempSync(join(tmpdir(), "server-test-sessions-"));
const dbFile = join(tmpDir, "test.db");

// Env BEFORE importing ../src/index — see ws-integration.test.ts for context.
process.env["DATABASE_URL"] = `file:${dbFile}`;

process.env["BETTER_AUTH_SECRET"] = "test-secret-32-chars-long-1234567";

process.env["BETTER_AUTH_URL"] = BASE_URL;

process.env["CORS_ORIGIN"] = BASE_URL;

process.env["NODE_ENV"] = "test";

let server: ReturnType<typeof Bun.serve> | null = null;

slowBeforeAll("serverStartup", async () => {
  const client = createClient({ url: `file:${dbFile}` });
  await applyMigrations(client);
  client.close();

  const mod = await import("../src/index");
  server = Bun.serve({
    port: TEST_PORT,
    fetch: mod.default.fetch,
    websocket: mod.default.websocket,
  });
});

afterAll(async () => {
  await server?.stop(true);
  rmSync(tmpDir, { recursive: true, force: true });
});

describe("account.deleteAccount", () => {
  slowIt(
    "passwordHashing",
    "clears the session cookie: the browser holds no session afterwards",
    async () => {
      const { device } = await signUp(BASE_URL, "pat-delete");

      await device.rpc.account.updateProfile({ name: "Pat Delete", username: "pat_delete" });

      expect(device.cookies.has("better-auth.session_token")).toBe(true);

      const result = await device.rpc.account.deleteAccount({ confirmation: "PAT_delete" });

      expect(result).toEqual({ ok: true });
      expect(device.lastSetCookies.some((c) => c.startsWith("better-auth.session_token="))).toBe(
        true,
      );
      expect(device.cookies.has("better-auth.session_token")).toBe(false);
    },
  );
});

// What this device holds after the response: its cookies with the
// forwarded `Set-Cookie`s applied.
function after(cookies: Map<string, string>, resHeaders: Headers): Map<string, string> {
  const next = new Map(cookies);
  storeCookies(next, resHeaders);

  return next;
}

// The app runs with the cookie cache off, so this builds the same better-auth
// over the same database with it on, and drives the procedures' logic with it.
// Imported after the env is set, like ../src/index.
async function createCachedAuth() {
  const { auth } = await import("@projects/auth");

  return betterAuth({
    ...auth.options,
    session: { cookieCache: { enabled: true, maxAge: 300 } },
  });
}

describe("revoking sessions with session.cookieCache on", () => {
  let cachedAuth: Awaited<ReturnType<typeof createCachedAuth>>;

  beforeAll(async () => {
    cachedAuth = await createCachedAuth();
  });

  async function device(
    path: "signUpEmail" | "signInEmail",
    email: string,
  ): Promise<Map<string, string>> {
    const { headers } =
      path === "signUpEmail"
        ? await cachedAuth.api.signUpEmail({
            body: { email, password, name: "Pat Devices" },
            returnHeaders: true,
          })
        : await cachedAuth.api.signInEmail({ body: { email, password }, returnHeaders: true });

    const cookies = new Map<string, string>();
    storeCookies(cookies, headers);

    return cookies;
  }

  // Whether the server still knows this device's session, past any cache.
  async function signedIn(cookies: Map<string, string>): Promise<boolean> {
    const session = await cachedAuth.api.getSession({
      headers: new Headers({ Cookie: cookieHeader(cookies) }),
      query: { disableCookieCache: true },
    });

    return session !== null;
  }

  slowIt(
    "passwordHashing",
    "revokeOtherSessions leaves this device signed in and the other refused",
    async () => {
      const thisDevice = await device("signUpEmail", "pat-others@test.local");
      const phone = await device("signInEmail", "pat-others@test.local");
      const resHeaders = new Headers();

      await revokeOtherSessionsKeepingCookies(
        (request) => cachedAuth.api.revokeOtherSessions(request),
        new Headers({ Cookie: cookieHeader(thisDevice) }),
        resHeaders,
      );

      expect(await signedIn(after(thisDevice, resHeaders))).toBe(true);
      expect(await signedIn(phone)).toBe(false);
    },
  );

  slowIt(
    "passwordHashing",
    "revokeSession leaves this device signed in and the revoked one refused",
    async () => {
      const thisDevice = await device("signUpEmail", "pat-one@test.local");
      const phone = await device("signInEmail", "pat-one@test.local");
      const headers = new Headers({ Cookie: cookieHeader(thisDevice) });
      const resHeaders = new Headers();

      const current = await cachedAuth.api.getSession({ headers });
      const sessions = await cachedAuth.api.listSessions({ headers });
      const target = sessions.find((s) => s.token !== current?.session.token);

      await revokeSessionKeepingCookies(
        {
          list: () => cachedAuth.api.listSessions({ headers }),
          revoke: (request) => cachedAuth.api.revokeSession(request),
        },
        { sessionId: target?.id ?? "", currentToken: current?.session.token ?? "" },
        headers,
        resHeaders,
      );

      expect(await signedIn(after(thisDevice, resHeaders))).toBe(true);
      expect(await signedIn(phone)).toBe(false);
    },
  );
});

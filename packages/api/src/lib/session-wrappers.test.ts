// Every better-auth mutation the API makes goes through a wrapper here named …KeepingSession,
// …KeepingCookies or …ClearingSession (lint: `local/auth-mutation-through-wrapper`). This
// checks the other half: each such wrapper forwards the Set-Cookie its better-auth call
// answers with onto the oRPC response, and no wrapper is left without a case below.
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { changePasswordKeepingSession } from "./change-password";
import { deleteAccountClearingSession } from "./delete-account";
import { revokeOtherSessionsKeepingCookies, revokeSessionKeepingCookies } from "./revoke-sessions";
import { updateProfileKeepingSession } from "./update-profile";

const WRAPPER = /(?:KeepingSession|KeepingCookies|ClearingSession)$/;

const COOKIE = "better-auth.session_data=fresh; Path=/; HttpOnly";

// What better-auth answers a cookie-changing call with.
const answer = async (): Promise<{ headers: Headers }> => ({
  headers: new Headers({ "Set-Cookie": COOKIE }),
});

const request = new Headers({ Cookie: "better-auth.session_token=old" });

// Each wrapper, called with a better-auth stand-in that answers with COOKIE.
const CASES = new Map<string, (resHeaders: Headers) => Promise<{ ok: true }>>([
  [
    "changePasswordKeepingSession",
    (resHeaders) =>
      changePasswordKeepingSession(
        answer,
        { currentPassword: "password123", newPassword: "password456" },
        request,
        resHeaders,
      ),
  ],
  [
    "deleteAccountClearingSession",
    (resHeaders) =>
      deleteAccountClearingSession(
        answer,
        { confirmation: "Pat", username: "pat" },
        request,
        resHeaders,
      ),
  ],
  [
    "revokeSessionKeepingCookies",
    (resHeaders) =>
      revokeSessionKeepingCookies(
        { list: async () => [{ id: "other", token: "t-other" }], revoke: answer },
        { sessionId: "other", currentToken: "t-mine" },
        request,
        resHeaders,
      ),
  ],
  [
    "revokeOtherSessionsKeepingCookies",
    (resHeaders) => revokeOtherSessionsKeepingCookies(answer, request, resHeaders),
  ],
  [
    "updateProfileKeepingSession",
    (resHeaders) =>
      updateProfileKeepingSession(answer, { name: "Pat", username: "pat" }, request, resHeaders),
  ],
]);

async function exportedWrappers(): Promise<Array<string>> {
  const modules = readdirSync(import.meta.dirname).filter(
    (file) => file.endsWith(".ts") && !file.endsWith(".test.ts"),
  );

  const names = await Promise.all(
    modules.map(async (file) => Object.keys(await import(`./${file}`))),
  );

  return names.flat().filter((name) => WRAPPER.test(name));
}

describe("better-auth session wrappers", () => {
  it("has a case for every wrapper in src/lib", async () => {
    expect((await exportedWrappers()).toSorted()).toEqual([...CASES.keys()].toSorted());
  });

  it.each([...CASES])("%s forwards better-auth's Set-Cookie", async (_name, call) => {
    const resHeaders = new Headers();

    await call(resHeaders);

    expect(resHeaders.getSetCookie()).toEqual([COOKIE]);
  });
});

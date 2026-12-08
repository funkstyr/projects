#!/usr/bin/env bun
/**
 * Fail when apps/web and apps/static's shared routes drift apart (route-parity.ts): a route
 * in both must match but for its room backend import, unless listed below with a reason.
 *
 * Run by `bun check` and CI via `bun check:route-parity`; exits 1 on any problem.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { routeParityProblems } from "./route-parity";
import type { RouteAllowlist, RouteFiles } from "./route-parity";

const ROOT = path.resolve(import.meta.dir, "..");

// Routes in both apps that may differ beyond the backend import.
const DIFFERS = new Map([
  [
    "__root.tsx",
    "each app's shell: web's has the API context, user menu and devtools; static's the PWA update",
  ],
  ["index.tsx", "web's home reads the API (orpc); static's has no server"],
  ["royalty.tsx", "static wraps the game in its own QueryProvider"],
  ["spacetraders.tsx", "static wraps the game in its own QueryProvider"],
  ["tic-tac-toe.tsx", "static wraps the game in its own QueryProvider"],
  ["royalty.m.index.tsx", "web gates opening a Room on a session; guest Rooms need none"],
  ["tic-tac-toe.m.index.tsx", "web gates opening a Room on a session; guest Rooms need none"],
]);

// Routes only the web app has: they need its server (sessions, the API).
const WEB_ONLY = new Map([
  ["account.tsx", "account settings need a session"],
  ["ai.tsx", "chats with the server's AI endpoint"],
  ["chat.tsx", "chat Rooms are Members-only, on the Bun server"],
  ["chat.index.tsx", "chat Rooms are Members-only, on the Bun server"],
  ["chat.r.$slug.tsx", "chat Rooms are Members-only, on the Bun server"],
  ["dashboard.tsx", "a signed-in page"],
  ["login.tsx", "sign-in"],
  ["-login-search.ts", "login's search params"],
  ["-login-search.test.ts", "login's search params"],
  ["-open-room-gate.ts", "the session gate on opening a Room"],
  ["-spacetraders.test.tsx", "renders the routes once; one app's copy is enough"],
]);

const STATIC_ONLY = new Map<string, string>();

const ALLOW: RouteAllowlist = { differs: DIFFERS, webOnly: WEB_ONLY, staticOnly: STATIC_ONLY };

function routes(app: string): RouteFiles {
  const dir = path.join(ROOT, "apps", app, "src", "routes");

  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)));

  return new Map(files.map((file) => [file, readFileSync(path.join(dir, file), "utf8")]));
}

const problems = routeParityProblems(routes("web"), routes("static"), ALLOW);

for (const problem of problems) {
  console.error(problem);
}

if (problems.length > 0) {
  process.exit(1);
}

console.warn("Route parity: apps/web and apps/static agree");

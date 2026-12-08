import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// user-menu.tsx is in the header of every page, so it's in the entry chunk. The sign-in client
// (better-auth) loads with user-menu-session.tsx instead, right after the first paint.
const USER_MENU = readFileSync(join(import.meta.dirname, "user-menu.tsx"), "utf8");

// A value import (not `import type`) of the module, which would bundle it with the entry.
function importsStatically(source: string, module: string): boolean {
  return new RegExp(`^import (?!type )[^;]*from "${module}";`, "m").test(source);
}

test("the header's user menu doesn't import the sign-in client", () => {
  expect(importsStatically(USER_MENU, "@/lib/auth-client")).toBe(false);
  expect(importsStatically(USER_MENU, 'better-auth[^"]*')).toBe(false);
});

test("it loads the session part with a dynamic import", () => {
  expect(importsStatically(USER_MENU, "./user-menu-session")).toBe(false);
  expect(USER_MENU).toContain('import("./user-menu-session")');
});

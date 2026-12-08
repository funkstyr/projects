import { describe, expect, test } from "bun:test";

import { routeParityProblems } from "./route-parity";
import type { RouteAllowlist } from "./route-parity";

const NONE: RouteAllowlist = { differs: new Map(), webOnly: new Map(), staticOnly: new Map() };

const route = (backend: string): string =>
  [
    'import { createFileRoute } from "@tanstack/react-router";',
    `import { roomBackend } from "${backend}";`,
    "",
    'export const Route = createFileRoute("/tic-tac-toe/")({ component: () => roomBackend });',
    "",
  ].join("\n");

describe("routeParityProblems", () => {
  test("passes routes that are byte-identical in both apps", () => {
    const files = new Map([["spacetraders.galaxy.tsx", "export const a = 1;\n"]]);

    expect(routeParityProblems(files, new Map(files), NONE)).toEqual([]);
  });

  test("names a route that one app changed", () => {
    const web = new Map([["spacetraders.galaxy.tsx", "export const a = 2;\n"]]);
    const stat = new Map([["spacetraders.galaxy.tsx", "export const a = 1;\n"]]);

    expect(routeParityProblems(web, stat, NONE)).toEqual([
      "spacetraders.galaxy.tsx differs between apps/web and apps/static: make the same change in both",
    ]);
  });

  test("lets the two apps import their own room backend", () => {
    const web = new Map([["tic-tac-toe.index.tsx", route("@/components/rooms/room-endpoint")]]);
    const stat = new Map([["tic-tac-toe.index.tsx", route("../components/room-backend")]]);

    expect(routeParityProblems(web, stat, NONE)).toEqual([]);
  });

  test("still names a route that differs beyond its backend import", () => {
    const web = new Map([["tic-tac-toe.index.tsx", route("@/components/rooms/room-endpoint")]]);

    const stat = new Map([
      ["tic-tac-toe.index.tsx", `${route("../components/room-backend")}// more\n`],
    ]);

    expect(routeParityProblems(web, stat, NONE)).toHaveLength(1);
  });

  test("names a route only one app has, unless it is allowed there", () => {
    const web = new Map([
      ["login.tsx", "a"],
      ["spacetraders.new.tsx", "b"],
    ]);

    const stat = new Map([["timer2.tsx", "c"]]);
    const allow: RouteAllowlist = { ...NONE, webOnly: new Map([["login.tsx", "sign-in"]]) };

    expect(routeParityProblems(web, stat, allow)).toEqual([
      "spacetraders.new.tsx is in apps/web/src/routes but not apps/static/src/routes: add it to both, or to WEB_ONLY with a reason",
      "timer2.tsx is in apps/static/src/routes but not apps/web/src/routes: add it to both, or to STATIC_ONLY with a reason",
    ]);
  });

  test("lets an allowed route differ, and fails an allowlist entry that no longer applies", () => {
    const web = new Map([
      ["__root.tsx", "web shell"],
      ["timer.tsx", "same"],
    ]);

    const stat = new Map([
      ["__root.tsx", "static shell"],
      ["timer.tsx", "same"],
    ]);

    const allow: RouteAllowlist = {
      differs: new Map([
        ["__root.tsx", "devtools"],
        ["timer.tsx", "stale"],
      ]),
      webOnly: new Map([["gone.tsx", "stale"]]),
      staticOnly: new Map(),
    };

    expect(routeParityProblems(web, stat, allow)).toEqual([
      "timer.tsx is allowed to differ but is the same in both apps: remove it from DIFFERS",
      "gone.tsx is allowed in WEB_ONLY but is not only in apps/web/src/routes: remove it",
    ]);
  });
});

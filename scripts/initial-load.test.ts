import { describe, expect, test } from "bun:test";

import {
  entryProblem,
  htmlEntryAssets,
  initialLoadAssets,
  normalizeBase,
  startManifestEntryAssets,
  staticImports,
  toDistPath,
} from "./initial-load";

describe("toDistPath", () => {
  test("drops the app's base path and the leading slash", () => {
    expect(toDistPath("/projects/assets/index-a1.js", "/projects/")).toBe("assets/index-a1.js");
    expect(toDistPath("/assets/index-a1.css", "/")).toBe("assets/index-a1.css");
  });

  test("leaves a path outside the base alone", () => {
    expect(toDistPath("https://cdn.example/x.js", "/projects/")).toBeUndefined();
  });
});

const HTML = `<!doctype html>
<html>
  <head>
    <link rel="icon" href="/projects/favicon.svg" />
    <script>(function(){})()</script>
    <script type="module" crossorigin src="/projects/assets/index-CWN_VMKx.js"></script>
    <link rel="modulepreload" crossorigin href="/projects/assets/vendor-AbCd1234.js">
    <link rel="stylesheet" crossorigin href="/projects/assets/index-BAwkp9nj.css">
    <link rel="manifest" href="/projects/manifest.webmanifest">
  </head>
</html>`;

describe("htmlEntryAssets", () => {
  test("lists the module script, its modulepreloads and the stylesheets, nothing else", () => {
    expect(htmlEntryAssets(HTML, "/projects/")).toEqual([
      "assets/index-CWN_VMKx.js",
      "assets/vendor-AbCd1234.js",
      "assets/index-BAwkp9nj.css",
    ]);
  });
});

describe("startManifestEntryAssets", () => {
  test("lists the root route's scripts, preloads and CSS once each", () => {
    const root = {
      css: ["/assets/index-BB6-QGln.css"],
      preloads: ["/assets/index-CRhuhqI_.js", "/assets/shared-x1.js"],
      scripts: [{ attrs: { type: "module", src: "/assets/index-CRhuhqI_.js" } }],
    };

    expect(startManifestEntryAssets(root)).toEqual([
      "assets/index-CRhuhqI_.js",
      "assets/shared-x1.js",
      "assets/index-BB6-QGln.css",
    ]);
  });
});

describe("staticImports", () => {
  test("finds a minified chunk's static imports, not its dynamic ones", () => {
    const code =
      'import{a as b}from"./shared-x1.js";import"./side-y2.js";const c=()=>import("./lazy-z3.js");export{c};';

    expect(staticImports(code)).toEqual(["shared-x1.js", "side-y2.js"]);
  });
});

describe("initialLoadAssets", () => {
  test("follows static imports from the entry, each asset once", () => {
    const imports = new Map([
      ["assets/index.js", ["shared.js", "react.js"]],
      ["assets/shared.js", ["react.js"]],
    ]);

    expect(
      initialLoadAssets(["assets/index.js", "assets/index.css"], (path) => imports.get(path) ?? []),
    ).toEqual(["assets/index.js", "assets/index.css", "assets/shared.js", "assets/react.js"]);
  });
});

describe("normalizeBase", () => {
  test("reads VITE_BASE_PATH as apps/static's vite.config.ts does", () => {
    expect(normalizeBase("projects")).toBe("/projects/");
    expect(normalizeBase("/projects")).toBe("/projects/");
    expect(normalizeBase("/projects/")).toBe("/projects/");
    expect(normalizeBase("/")).toBe("/");
    expect(normalizeBase("")).toBe("/");
  });
});

// A base that doesn't match the hrefs, or a TanStack Start manifest that changed shape, would
// otherwise measure a 0 kB initial load: a big shrink that passes the budget.
describe("entryProblem", () => {
  test("accepts an entry with a script and a stylesheet", () => {
    expect(entryProblem("static", ["assets/index-a1.js", "assets/index-b2.css"])).toBeUndefined();
  });

  test("says when the entry couldn't be found at all", () => {
    expect(entryProblem("web", undefined)).toBe(
      "web: found no entry assets (index.html or TanStack Start's manifest) to measure the initial load",
    );
  });

  test("says when the entry has no script or no stylesheet", () => {
    expect(entryProblem("static", [])).toBe(
      "static: the initial load has no entry script and no stylesheet",
    );
    expect(entryProblem("static", ["assets/index-b2.css"])).toBe(
      "static: the initial load has no entry script",
    );
    expect(entryProblem("web", ["assets/index-a1.js"])).toBe(
      "web: the initial load has no stylesheet",
    );
  });
});

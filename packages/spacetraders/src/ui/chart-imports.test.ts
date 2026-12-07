import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vitest";

const SRC = join(import.meta.dirname, "..");

function sourceFiles(dir: string): Array<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);

    if (entry.isDirectory()) {
      return sourceFiles(path);
    }

    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const FILES = sourceFiles(SRC).map((path) => ({
  path: relative(SRC, path),
  text: readFileSync(path, "utf8"),
}));

// A value import (not `import type`) of the charts library.
const CHARTS_VALUE_IMPORT = /^import (?!type )[^;]*from "@tanstack\/charts[^"]*";/m;

// Static value imports of a plot module (`import { X } from "./x-plot"`); `import type` is erased
// and `import("./x-plot")` is the lazy load.
const STATIC_PLOT_IMPORT = /^import (?!type )[^;]*from "[^"]*-plot";/m;

test("only plot modules import the charts library", () => {
  const importers = FILES.filter((file) => CHARTS_VALUE_IMPORT.test(file.text)).map(
    (file) => file.path,
  );

  expect(importers.length).toBeGreaterThan(0);
  expect(importers.filter((path) => !path.endsWith("-plot.tsx"))).toEqual([]);
});

test("plot modules are only loaded with a dynamic import, so the charts library is its own chunk", () => {
  const staticImporters = FILES.filter((file) => STATIC_PLOT_IMPORT.test(file.text)).map(
    (file) => file.path,
  );

  expect(staticImporters).toEqual([]);
});

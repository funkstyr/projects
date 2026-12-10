import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const IMPORT = /import \{([^}]*)\} from "@playwright\/test"/g;

// Every value apps/e2e imports from @playwright/test: the flake gate's runs
// map that import to cpu-throttle/playwright-test.ts. Type-only names are
// erased before Playwright runs a spec, so they needn't be exported there.
function importedValues(): Array<string> {
  const files = [...new Bun.Glob("**/*.ts").scanSync({ cwd: import.meta.dir })].filter(
    (file) => !file.startsWith("node_modules/") && !file.startsWith("cpu-throttle/"),
  );

  const names = files.flatMap((file) =>
    [...readFileSync(join(import.meta.dir, file), "utf8").matchAll(IMPORT)].flatMap(
      ([, list = ""]) =>
        list
          .split(",")
          .map((name) => name.trim())
          .filter((name) => name !== "" && !name.startsWith("type "))
          .map((name) => name.split(" as ")[0] ?? name),
    ),
  );

  return [...new Set(names)].toSorted((a, b) => a.localeCompare(b));
}

describe("the flake gate's @playwright/test (cpu-throttle)", () => {
  test("finds the values specs import", () => {
    expect(importedValues()).toEqual(expect.arrayContaining(["defineConfig", "expect", "test"]));
  });

  test("exports every value apps/e2e imports from @playwright/test", async () => {
    const exported = Object.keys(await import("./cpu-throttle/playwright-test"));

    expect(importedValues().filter((name) => !exported.includes(name))).toEqual([]);
  });
});

import { describe, expect, test } from "bun:test";

import { directives } from "./suppression-inventory";

// Against the repo's own files: what `bun lint` skips, the budget doesn't count.
describe("directives", () => {
  const found = directives();
  const files = new Set(found.map((d) => d.file));

  test("finds a disable comment in a file `bun lint` reads", () => {
    expect(found).toContainEqual({
      file: "apps/server/test-bun/slow-test.ts",
      message: "disables local/no-test-timeout-override",
    });
  });

  test("skips what the repo's anchored ignorePatterns leave out: generated and vendored code", () => {
    const skipped = [...files].filter((file) =>
      /^(packages\/spacetraders-api\/src\/gen|tools\/oxlint\/anti-slop|\.agents)\//.test(file),
    );

    expect(skipped).toEqual([]);
  });
});

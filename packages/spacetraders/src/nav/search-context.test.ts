import { expect, test } from "vitest";

import { applySearchPatch } from "./search-context";

test("a patch sets keys, removes keys set to undefined, and keeps the rest", () => {
  const next = applySearchPatch(
    { "wp.q": "ice", "wp.page": 2, other: "kept" },
    { "wp.q": undefined, "wp.type": "MOON", "wp.page": undefined },
  );

  expect(next).toEqual({ "wp.type": "MOON", other: "kept" });
});

test("an empty patch returns the same search", () => {
  const search = { a: "1" };

  expect(applySearchPatch(search, {})).toBe(search);
});

import { expect, it } from "vitest";

import { stSearchParams } from "./search-params";

it("keeps text and number values", () => {
  expect(stSearchParams({ "wp.type": "MOON,PLANET", "wp.page": 2 })).toEqual({
    "wp.type": "MOON,PLANET",
    "wp.page": 2,
  });
});

it("drops values the router parsed into other JSON types", () => {
  expect(stSearchParams({ a: ["x"], b: { c: 1 }, d: true, e: null, f: "kept" })).toEqual({
    f: "kept",
  });
});

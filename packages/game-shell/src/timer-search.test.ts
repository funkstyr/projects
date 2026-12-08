import { expect, it } from "vitest";

import { validateTimerSearch } from "./timer-search";

it("opens the timer list when the search says nothing", () => {
  expect(validateTimerSearch({})).toEqual({ view: "list", kind: undefined, id: undefined });
});

it("keeps a view, kind and id that name a timer", () => {
  expect(validateTimerSearch({ view: "run", kind: "set", id: "t1" })).toEqual({
    view: "run",
    kind: "set",
    id: "t1",
  });
});

it("falls back to the list on a malformed search", () => {
  expect(validateTimerSearch({ view: "dance", kind: "set" })).toEqual({
    view: "list",
    kind: undefined,
    id: undefined,
  });
});

it("falls back to the list when the id isn't a string (the router parses `?id=12` as a number)", () => {
  expect(validateTimerSearch({ view: "run", kind: "set", id: 12 })).toEqual({
    view: "list",
    kind: undefined,
    id: undefined,
  });
});

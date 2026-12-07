import { expect, test } from "vitest";

import {
  clearFiltersPatch,
  facetPatch,
  pagePatch,
  queryPatch,
  readTableState,
  sortPatch,
} from "./table-url-state";

const KEYS = { facetIds: ["type", "trait"], sortIds: ["symbol", "type"] };

test("reads search, facets, sort and page under the table's prefix", () => {
  const state = readTableState(
    { "wp.q": "moon", "wp.type": "PLANET,MOON", "wp.sort": "-symbol", "wp.page": 2 },
    "wp",
    KEYS,
  );

  expect(state).toEqual({
    query: "moon",
    facets: { type: ["PLANET", "MOON"] },
    sort: { id: "symbol", desc: true },
    page: 2,
  });
});

test("another table's keys and unknown keys are ignored", () => {
  const state = readTableState({ "goods.q": "ore", "wp.color": "red", "wp.trait": "" }, "wp", KEYS);

  expect(state).toEqual({ query: "", facets: {}, sort: null, page: 1 });
});

test("bad values are dropped: unknown sort column, page below 1 or not a whole number", () => {
  const state = readTableState({ "wp.sort": "-fuel", "wp.page": "zero" }, "wp", KEYS);

  expect(state).toEqual({ query: "", facets: {}, sort: null, page: 1 });
  expect(readTableState({ "wp.page": -3 }, "wp", KEYS).page).toBe(1);
  expect(readTableState({ "wp.page": 2.5 }, "wp", KEYS).page).toBe(1);
});

test("a query the router parsed as a number is still a query, and a page string is a page", () => {
  const state = readTableState({ "wp.q": 42, "wp.page": "3" }, "wp", KEYS);

  expect(state.query).toBe("42");
  expect(state.page).toBe(3);
});

test("facet values are trimmed and deduplicated", () => {
  const state = readTableState({ "wp.type": " MOON,,MOON,PLANET " }, "wp", KEYS);

  expect(state.facets).toEqual({ type: ["MOON", "PLANET"] });
});

test("changing a filter or the search returns to page 1", () => {
  expect(facetPatch("wp", "type", ["MOON", "PLANET"])).toEqual({
    "wp.type": "MOON,PLANET",
    "wp.page": undefined,
  });

  expect(facetPatch("wp", "type", [])).toEqual({ "wp.type": undefined, "wp.page": undefined });
  expect(queryPatch("wp", "ice")).toEqual({ "wp.q": "ice", "wp.page": undefined });
  expect(queryPatch("wp", "")).toEqual({ "wp.q": undefined, "wp.page": undefined });
});

test("sort is the column id, prefixed with - when descending", () => {
  expect(sortPatch("wp", { id: "type", desc: true })).toEqual({
    "wp.sort": "-type",
    "wp.page": undefined,
  });

  expect(sortPatch("wp", null)).toEqual({ "wp.sort": undefined, "wp.page": undefined });
});

test("page 1 leaves the page out of the URL; later pages are numbers", () => {
  expect(pagePatch("wp", 1)).toEqual({ "wp.page": undefined });
  expect(pagePatch("wp", 3)).toEqual({ "wp.page": 3 });
});

test("clearing filters drops the search, every facet and the page, and keeps the sort", () => {
  expect(clearFiltersPatch("wp", ["type", "trait"])).toEqual({
    "wp.q": undefined,
    "wp.type": undefined,
    "wp.trait": undefined,
    "wp.page": undefined,
  });
});

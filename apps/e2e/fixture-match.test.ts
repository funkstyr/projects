import { describe, expect, test } from "bun:test";

import { findEntry } from "./tests/spacetraders/fixture-match";
import type { FixtureEntry } from "./tests/spacetraders/fixture-match";

const API = "https://api.spacetraders.io/v2";

const ships: FixtureEntry = { method: "GET", path: "/my/ships", status: 200, body: "ships" };

const page2: FixtureEntry = {
  method: "GET",
  path: "/agents?page=2&limit=20",
  status: 200,
  body: "agents page 2",
};

function find(entries: ReadonlyArray<FixtureEntry>, method: string, url: string) {
  return findEntry(entries, method, new URL(`${API}${url}`));
}

describe("findEntry", () => {
  test("a recorded query matches exactly", () => {
    expect(find([page2], "GET", "/agents?page=2&limit=20")).toBe(page2);
    expect(find([page2], "GET", "/agents?page=3&limit=20")).toBeUndefined();
  });

  test("a query-less fixture answers its path, and its first page at any limit", () => {
    expect(find([ships], "GET", "/my/ships")).toBe(ships);
    expect(find([ships], "GET", "/my/ships?page=1&limit=20")).toBe(ships);
    expect(find([ships], "GET", "/my/ships?limit=10&page=1")).toBe(ships);
  });

  test("a query-less fixture does not answer page 2", () => {
    expect(find([ships], "GET", "/my/ships?page=2&limit=20")).toBeUndefined();
  });

  test("a query-less fixture does not answer other query parameters", () => {
    expect(find([ships], "GET", "/my/ships?page=1&limit=20&type=MOON")).toBeUndefined();
  });

  test("method must match", () => {
    expect(find([ships], "POST", "/my/ships")).toBeUndefined();
  });

  test("the last matching entry wins", () => {
    const later = { ...ships, body: "later" };

    expect(find([ships, later], "GET", "/my/ships?page=1&limit=20")).toBe(later);
  });
});

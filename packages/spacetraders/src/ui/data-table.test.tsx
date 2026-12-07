import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import type { SearchParams } from "../nav/search-context";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import type { OnSearch } from "../test/render-st";
import { DataTable } from "./data-table";
import type { Facet } from "./data-table";
import { columnHelper } from "./table-features";

type Ship = { symbol: string; role: string; system: string; fuel: number };

const SHIPS: Array<Ship> = [
  { symbol: "B-2", role: "HAULER", system: "X1", fuel: 30 },
  { symbol: "A-1", role: "COMMAND", system: "X1", fuel: 90 },
  { symbol: "C-3", role: "HAULER", system: "X2", fuel: 60 },
  { symbol: "D-4", role: "EXCAVATOR", system: "X2", fuel: 10 },
];

// 45 ships, S-01..S-45, for paging (20 a page).
const FLEET: Array<Ship> = Array.from({ length: 45 }, (_, index) => ({
  symbol: `S-${String(index + 1).padStart(2, "0")}`,
  role: index % 3 === 0 ? "COMMAND" : "HAULER",
  system: "X1",
  fuel: index,
}));

const helper = columnHelper<Ship>();

const COLUMNS = [
  helper.accessor("symbol", { header: "Symbol" }),
  helper.accessor("role", { header: "Role" }),
  helper.accessor("fuel", { header: "Fuel" }),
];

const FACETS: ReadonlyArray<Facet<Ship>> = [
  { id: "role", label: "Role", values: (ship) => [ship.role] },
  { id: "system", label: "System", values: (ship) => [ship.system] },
];

function searchText(ship: Ship): ReadonlyArray<string> {
  return [ship.symbol, ship.role];
}

function shipHref(ship: Ship): string {
  return `/spacetraders/fleet/${ship.symbol}`;
}

const noFetch = fixtureFetch(loadFixture("status"));

const SLOW = { timeout: 5000 };

function symbols(): Array<string> {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

function chip(facet: string, value: string): HTMLElement {
  const group = screen.getByRole("group", { name: facet });

  return within(group).getByRole("button", { name: new RegExp(`^${value} \\d+$`) });
}

function resultCount(): string {
  return screen.getByRole("status").textContent;
}

type FilterOptions = { search?: SearchParams; onSearch?: OnSearch; data?: Array<Ship> };

function renderFiltered({ search = {}, onSearch, data = SHIPS }: FilterOptions = {}): void {
  renderSt(
    <DataTable
      data={data}
      columns={COLUMNS}
      emptyText="No ships"
      name="ships"
      urlKey="ships"
      search={searchText}
      facets={FACETS}
    />,
    noFetch,
    onSearch === undefined ? { search } : { search, onSearch },
  );
}

test("sorts by a column on header click and sets aria-sort", () => {
  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch);

  const header = screen.getByRole("columnheader", { name: /fuel/i });

  expect(header.getAttribute("aria-sort")).toBe("none");

  fireEvent.click(within(header).getByRole("button"));

  expect(header.getAttribute("aria-sort")).toBe("ascending");
  expect(symbols()).toEqual(["D-4", "B-2", "C-3", "A-1"]);

  fireEvent.click(within(header).getByRole("button"));

  expect(header.getAttribute("aria-sort")).toBe("descending");
  expect(symbols()).toEqual(["A-1", "C-3", "B-2", "D-4"]);

  fireEvent.click(within(header).getByRole("button"));

  expect(header.getAttribute("aria-sort")).toBe("none");
});

test("header sort buttons are named by the header text", () => {
  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch);

  expect(screen.getByRole("button", { name: "Sort by Fuel" })).toBeTruthy();
});

test("the search box narrows rows over the chosen text, and its clear button restores them", async () => {
  renderFiltered();

  const box = screen.getByRole("searchbox", { name: "Search ships" });

  fireEvent.change(box, { target: { value: "excav" } });

  await waitFor(() => expect(symbols()).toEqual(["D-4"]), SLOW);

  expect(resultCount()).toBe("1 of 4");

  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

  await waitFor(() => expect(symbols()).toHaveLength(4), SLOW);
});

test("facet chips show per-value counts from the data", () => {
  renderFiltered();

  expect(chip("Role", "HAULER").textContent).toBe("HAULER 2");
  expect(chip("Role", "COMMAND").textContent).toBe("COMMAND 1");
  expect(chip("System", "X2").textContent).toBe("X2 2");
  expect(chip("Role", "HAULER").getAttribute("aria-pressed")).toBe("false");
});

test("values within a facet are OR, facets are AND, and counts reflect the other facets", () => {
  renderFiltered();

  fireEvent.click(chip("System", "X2"));

  expect(chip("Role", "HAULER").textContent).toBe("HAULER 1");
  expect(chip("Role", "COMMAND").textContent).toBe("COMMAND 0");
  expect(chip("System", "X1").textContent).toBe("X1 2");

  fireEvent.click(chip("Role", "HAULER"));
  fireEvent.click(chip("Role", "EXCAVATOR"));

  expect(chip("Role", "HAULER").getAttribute("aria-pressed")).toBe("true");
  expect(symbols().toSorted()).toEqual(["C-3", "D-4"]);
  expect(resultCount()).toBe("2 of 4");
});

test("active filters show as removable chips, and Clear all drops every filter", () => {
  renderFiltered();

  fireEvent.click(chip("Role", "HAULER"));
  fireEvent.click(chip("System", "X1"));

  expect(symbols()).toEqual(["B-2"]);

  fireEvent.click(screen.getByRole("button", { name: "Remove System: X1" }));

  expect(symbols().toSorted()).toEqual(["B-2", "C-3"]);

  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));

  expect(symbols()).toHaveLength(4);
  expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
});

test("no matching rows shows emptyText", () => {
  renderFiltered();

  fireEvent.click(chip("System", "X1"));
  fireEvent.click(chip("Role", "EXCAVATOR"));

  expect(screen.getByText("No ships")).toBeTruthy();
  expect(screen.queryAllByRole("cell")).toHaveLength(0);
  expect(resultCount()).toBe("0 of 4");
});

test("more than 20 rows page 20 at a time, and a filter change returns to page 1", () => {
  renderFiltered({ data: FLEET });

  expect(symbols()).toHaveLength(20);
  expect(screen.getByText("Page 1 of 3")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Previous page" })).toHaveProperty("disabled", true);

  fireEvent.click(screen.getByRole("button", { name: "Next page" }));

  expect(screen.getByText("Page 2 of 3")).toBeTruthy();
  expect(symbols()[0]).toBe("S-21");

  fireEvent.click(chip("Role", "HAULER"));

  expect(screen.getByText("Page 1 of 2")).toBeTruthy();
  expect(symbols()[0]).toBe("S-02");
});

test("20 rows or fewer show no pager", () => {
  renderFiltered();

  expect(screen.queryByText(/^Page /)).toBeNull();
});

test("state is read from the URL: search, facets, sort and page", () => {
  renderFiltered({
    data: FLEET,
    search: { "ships.role": "HAULER", "ships.sort": "-fuel", "ships.page": 2 },
  });

  expect(chip("Role", "HAULER").getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("Page 2 of 2")).toBeTruthy();
  expect(symbols()[0]).toBe("S-15");

  expect(screen.getByRole("columnheader", { name: /fuel/i }).getAttribute("aria-sort")).toBe(
    "descending",
  );
});

test("a search in the URL fills the box and filters", () => {
  renderFiltered({ search: { "ships.q": "c-3" } });

  expect(screen.getByRole("searchbox", { name: "Search ships" })).toHaveProperty("value", "c-3");
  expect(symbols()).toEqual(["C-3"]);
});

test("changes are written to the URL under the table's key", async () => {
  const onSearch = vi.fn<OnSearch>();

  renderFiltered({ data: FLEET, onSearch });

  fireEvent.click(chip("Role", "HAULER"));

  expect(onSearch).toHaveBeenLastCalledWith({ "ships.role": "HAULER" }, { replace: false });

  fireEvent.click(chip("Role", "COMMAND"));

  expect(onSearch).toHaveBeenLastCalledWith({ "ships.role": "HAULER,COMMAND" }, { replace: false });

  fireEvent.click(screen.getByRole("button", { name: "Sort by Fuel" }));

  expect(onSearch).toHaveBeenLastCalledWith(
    { "ships.role": "HAULER,COMMAND", "ships.sort": "fuel" },
    { replace: false },
  );

  fireEvent.click(screen.getByRole("button", { name: "Next page" }));

  expect(onSearch).toHaveBeenLastCalledWith(
    { "ships.role": "HAULER,COMMAND", "ships.sort": "fuel", "ships.page": 2 },
    { replace: false },
  );

  fireEvent.change(screen.getByRole("searchbox", { name: "Search ships" }), {
    target: { value: "s-4" },
  });

  await waitFor(
    () =>
      expect(onSearch).toHaveBeenLastCalledWith(
        { "ships.role": "HAULER,COMMAND", "ships.sort": "fuel", "ships.q": "s-4" },
        { replace: true },
      ),
    SLOW,
  );
});

test("bad URL values are ignored: unknown facet values, sort columns and pages", () => {
  renderFiltered({
    search: { "ships.role": "PIRATE", "ships.sort": "-colour", "ships.page": 9, other: "x" },
  });

  expect(symbols()).toEqual(["B-2", "A-1", "C-3", "D-4"]);
  expect(resultCount()).toBe("4 of 4");
  expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
});

test("a table without a URL key keeps its state in memory", () => {
  const onSearch = vi.fn<OnSearch>();

  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch, {
    onSearch,
  });

  fireEvent.click(screen.getByRole("button", { name: "Sort by Fuel" }));

  expect(symbols()[0]).toBe("D-4");
  expect(onSearch).not.toHaveBeenCalled();
});

test("a table without search or facets shows no filter controls", () => {
  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch);

  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
});

test("rows link via getRowHref", () => {
  renderSt(
    <DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" getRowHref={shipHref} />,
    noFetch,
  );

  const link = screen.getByRole("link", { name: "A-1" });

  expect(link.getAttribute("href")).toBe("/spacetraders/fleet/A-1");
  expect(screen.getAllByRole("link")).toHaveLength(4);
});

test("the mobile sort control orders rows and flips direction", () => {
  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch);

  fireEvent.click(screen.getByRole("combobox", { name: "Sort by" }));
  fireEvent.click(screen.getByRole("option", { name: "Fuel" }));

  expect(symbols()).toEqual(["D-4", "B-2", "C-3", "A-1"]);

  fireEvent.click(screen.getByRole("button", { name: "Sort ascending" }));

  expect(symbols()).toEqual(["A-1", "C-3", "B-2", "D-4"]);
});

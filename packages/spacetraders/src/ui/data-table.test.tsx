import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { DataTable } from "./data-table";
import type { Filter } from "./data-table";
import { columnHelper } from "./table-features";

type Ship = { symbol: string; role: string; fuel: number };

const SHIPS: Array<Ship> = [
  { symbol: "B-2", role: "HAULER", fuel: 30 },
  { symbol: "A-1", role: "COMMAND", fuel: 90 },
  { symbol: "C-3", role: "HAULER", fuel: 60 },
];

const helper = columnHelper<Ship>();

const COLUMNS = [
  helper.accessor("symbol", { header: "Symbol" }),
  helper.accessor("role", { header: "Role" }),
  helper.accessor("fuel", { header: "Fuel" }),
];

const ROLE_FILTER: Filter<Ship> = {
  id: "role",
  label: "Role",
  options: [
    { value: "HAULER", label: "Hauler" },
    { value: "COMMAND", label: "Command" },
  ],
  match: (row, value) => row.role === value,
};

const FILTERS = [ROLE_FILTER];
const HAULERS = SHIPS.filter((s) => s.role === "HAULER");

function shipHref(ship: Ship): string {
  return `/spacetraders/fleet/${ship.symbol}`;
}

const noFetch = fixtureFetch(loadFixture("status"));

function symbols(): Array<string> {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

test("sorts by a column on header click and sets aria-sort", () => {
  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch);

  const header = screen.getByRole("columnheader", { name: /fuel/i });

  expect(header.getAttribute("aria-sort")).toBe("none");

  fireEvent.click(within(header).getByRole("button"));

  expect(header.getAttribute("aria-sort")).toBe("ascending");
  expect(symbols()).toEqual(["B-2", "C-3", "A-1"]);

  fireEvent.click(within(header).getByRole("button"));

  expect(header.getAttribute("aria-sort")).toBe("descending");
  expect(symbols()).toEqual(["A-1", "C-3", "B-2"]);
});

test("filter narrows rows and shows emptyText when none match", () => {
  renderSt(
    <DataTable data={HAULERS} columns={COLUMNS} emptyText="No ships" filters={FILTERS} />,
    noFetch,
  );

  expect(symbols()).toHaveLength(2);

  fireEvent.click(screen.getByRole("combobox", { name: "Role" }));
  fireEvent.click(screen.getByRole("option", { name: "Command" }));

  expect(screen.getAllByRole("columnheader")).toHaveLength(3);
  expect(screen.getByText("No ships")).toBeTruthy();
  expect(screen.queryAllByRole("cell")).toHaveLength(0);
});

test("a filter keeps only matching rows", () => {
  renderSt(
    <DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" filters={FILTERS} />,
    noFetch,
  );

  fireEvent.click(screen.getByRole("combobox", { name: "Role" }));
  fireEvent.click(screen.getByRole("option", { name: "Hauler" }));

  expect(symbols().toSorted()).toEqual(["B-2", "C-3"]);
});

test("rows link via getRowHref", () => {
  renderSt(
    <DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" getRowHref={shipHref} />,
    noFetch,
  );

  const link = screen.getByRole("link", { name: "A-1" });

  expect(link.getAttribute("href")).toBe("/spacetraders/fleet/A-1");
  expect(screen.getAllByRole("link")).toHaveLength(3);
});

test("the mobile sort control orders rows and flips direction", () => {
  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch);

  fireEvent.click(screen.getByRole("combobox", { name: "Sort by" }));
  fireEvent.click(screen.getByRole("option", { name: "Fuel" }));

  expect(symbols()).toEqual(["B-2", "C-3", "A-1"]);

  fireEvent.click(screen.getByRole("button", { name: "Sort ascending" }));

  expect(symbols()).toEqual(["A-1", "C-3", "B-2"]);
});

test("header sort buttons are named by the header text", () => {
  renderSt(<DataTable data={SHIPS} columns={COLUMNS} emptyText="No ships" />, noFetch);

  expect(screen.getByRole("button", { name: "Sort by Fuel" })).toBeTruthy();
});

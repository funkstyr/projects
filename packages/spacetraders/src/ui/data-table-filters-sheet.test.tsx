import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";

import type { SearchParams } from "../nav/search-context";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { DataTable } from "./data-table";
import type { Facet } from "./data-table";
import { columnHelper } from "./table-features";

// Below 640px the facets sit behind one Filters button that opens a sheet; wider, they're chips
// above the table. jsdom applies no CSS, so both are in the document: these tests drive the sheet.

type Ship = { symbol: string; role: string; system: string };

const SHIPS: Array<Ship> = [
  { symbol: "B-2", role: "HAULER", system: "X1" },
  { symbol: "A-1", role: "COMMAND", system: "X1" },
  { symbol: "C-3", role: "HAULER", system: "X2" },
  { symbol: "D-4", role: "EXCAVATOR", system: "X2" },
];

const helper = columnHelper<Ship>();

const COLUMNS = [helper.accessor("symbol", { header: "Symbol" })];

const FACETS: ReadonlyArray<Facet<Ship>> = [
  { id: "role", label: "Role", values: (ship) => [ship.role] },
  { id: "system", label: "System", values: (ship) => [ship.system] },
];

const SLOW = { timeout: 5000 };

function searchText(ship: Ship): ReadonlyArray<string> {
  return [ship.symbol];
}

function renderShips(search: SearchParams = {}): void {
  renderSt(
    <DataTable
      data={SHIPS}
      columns={COLUMNS}
      emptyText="No ships"
      name="ships"
      urlKey="ships"
      search={searchText}
      facets={FACETS}
    />,
    fixtureFetch(loadFixture("status")),
    { search },
  );
}

function symbols(): Array<string> {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

test("the Filters button says how many filters are on", () => {
  renderShips({ "ships.role": "HAULER,COMMAND", "ships.system": "X1" });

  const button = screen.getByRole("button", { name: "Filters, 3 on" });

  expect(button.getAttribute("aria-haspopup")).toBe("dialog");
});

test("with none on, it's just Filters", () => {
  renderShips();

  expect(screen.getByRole("button", { name: "Filters" })).toBeTruthy();
});

test("the sheet holds each facet's chips; a choice there filters the table, and its button closes it", async () => {
  renderShips();

  fireEvent.click(screen.getByRole("button", { name: "Filters" }));

  const sheet = await screen.findByRole("dialog", { name: "Filters" }, SLOW);
  const role = within(sheet).getByRole("group", { name: "Role" });

  expect(within(sheet).getByRole("group", { name: "System" })).toBeTruthy();

  fireEvent.click(within(role).getByRole("button", { name: "HAULER 2" }));

  await waitFor(() => expect(symbols()).toEqual(["B-2", "C-3"]), SLOW);

  fireEvent.click(within(sheet).getByRole("button", { name: "Show 2 ships" }));

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).toBeNull(), SLOW);

  expect(screen.getByRole("button", { name: "Filters, 1 on" })).toBeTruthy();
});

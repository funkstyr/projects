import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { System } from "@projects/spacetraders-api/query";

import type { Navigate } from "../nav/link-contexts";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { GalaxyMap } from "./galaxy-map";
import type { GalaxyRow } from "./galaxy-rows";

function row(symbol: string, x: number, y: number, hasShips: boolean): GalaxyRow {
  const system: System = {
    symbol,
    sectorSymbol: "X1",
    type: "RED_STAR",
    x,
    y,
    waypoints: [],
    factions: [],
  };

  return { symbol, reasons: ["lookup"], system, distance: 0, hasShips };
}

const ROWS = [row("X1-A", 0, 0, true), row("X1-B", 100, 50, false)];

const UNLOADED: ReadonlyArray<GalaxyRow> = [{ ...row("X1-A", 0, 0, false), system: undefined }];

it("clicking a system mark navigates to that system", async () => {
  const navigate = vi.fn<Navigate>();

  renderSt(<GalaxyMap rows={ROWS} hqSymbol="X1-A" />, fixtureFetch(loadFixture("status")), {
    navigate,
  });

  // The map loads lazily (the charts library is its own chunk).
  const map = await screen.findByLabelText("Galaxy map", { selector: "svg" }, { timeout: 5000 });

  // jsdom has no layout: give the SVG its viewBox size so a click maps to scene coordinates.
  vi.spyOn(map, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 480, 320));

  // The systems are drawn first, in the rows' order: the second circle is X1-B.
  const mark = map.querySelectorAll("circle")[1];

  fireEvent.click(map, {
    clientX: Number(mark?.getAttribute("cx")),
    clientY: Number(mark?.getAttribute("cy")),
  });

  expect(navigate).toHaveBeenCalledWith("/spacetraders/systems/X1-B");
});

it("the legend says in text what the marks are", () => {
  renderSt(<GalaxyMap rows={ROWS} hqSymbol="X1-A" />, fixtureFetch(loadFixture("status")));

  const legend = screen.getByRole("list", { name: "Legend" });

  expect(
    within(legend)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Known systems (2)", "HQ (X1-A)", "Your ships (1 system)"]);
});

it("with no system loaded yet there is no map", () => {
  renderSt(<GalaxyMap rows={UNLOADED} hqSymbol="X1-A" />, fixtureFetch(loadFixture("status")));

  expect(screen.queryByRole("figure")).toBeNull();
});

import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { Ship } from "@projects/spacetraders-api/query";

import type { Navigate } from "../nav/link-contexts";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { syntheticWaypoints } from "../test/waypoint-fixtures";
import { SystemMap } from "./system-map";

const SYSTEM = "X1-TEST";

const NO_SHIPS: ReadonlyArray<Ship> = [];

it("clicking a waypoint mark navigates to that waypoint", async () => {
  const navigate = vi.fn<Navigate>();

  // W1 and W2 are PLANETs, W3 a MOON: the second circle drawn is W2.
  renderSt(
    <SystemMap systemSymbol={SYSTEM} waypoints={syntheticWaypoints(SYSTEM, 3)} ships={NO_SHIPS} />,
    fixtureFetch(loadFixture("status")),
    { navigate },
  );

  // The map loads lazily (the charts library is its own chunk).
  const map = await screen.findByLabelText(`${SYSTEM} map`, { selector: "svg" }, { timeout: 5000 });

  // jsdom has no layout: give the SVG its viewBox size so a click maps to scene coordinates.
  vi.spyOn(map, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 480, 320));

  const mark = map.querySelectorAll("circle")[1];

  fireEvent.click(map, {
    clientX: Number(mark?.getAttribute("cx")),
    clientY: Number(mark?.getAttribute("cy")),
  });

  expect(navigate).toHaveBeenCalledWith(`/spacetraders/systems/${SYSTEM}/${SYSTEM}-W2`);
});

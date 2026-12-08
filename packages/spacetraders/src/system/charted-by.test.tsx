import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { WaypointScreen } from "./waypoint-screen";

it("a waypoint the game charted names its faction, not a link to an agent", async () => {
  renderSt(
    <WaypointScreen systemSymbol="X1-DG43" waypointSymbol="X1-DG43-A1" />,
    fixtureFetch(loadFixture("waypoint"), loadFixture("market")),
  );

  const chartedBy = await screen.findByText(/^Charted by COSMIC on /);

  expect(chartedBy.textContent).toMatch(/2026/);
  expect(screen.queryByRole("link", { name: "COSMIC" })).toBeNull();
});

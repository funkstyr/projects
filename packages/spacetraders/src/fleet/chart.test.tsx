import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { WaypointScreen } from "../system/waypoint-screen";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import {
  atAsteroid,
  recordedShip,
  SHIP_SYMBOL,
  shipFixture,
  withStatus,
} from "../test/ship-fixtures";
import { spyFetch } from "../test/spy-fetch";
import { SURVEY_AGENT } from "../test/survey-fixtures";
import { ShipScreen } from "./ship-screen";
import { systemWaypointsQuery } from "./system-waypoints-query";

const ASTEROID = "X1-DG43-BE5F";
const ASTEROID_PATH = `/systems/X1-DG43/waypoints/${ASTEROID}`;

beforeEach(() => {
  saveAgent(defaultSessionStore(), SURVEY_AGENT);
});

// Who charted the asteroid, as the system's waypoint list (the System screen's, the navigate
// picker's) has it.
function ListedChart(): ReactElement {
  const { data } = useQuery(systemWaypointsQuery("X1-DG43", true));

  const asteroid = data?.find((waypoint) => waypoint.symbol === ASTEROID);

  return <p>listed by {asteroid?.chart?.submittedBy ?? "nobody"}</p>;
}

// Chart, once the waypoint it's at has loaded and it can run.
async function enabledChart(): Promise<HTMLElement> {
  const chart = await screen.findByRole("button", { name: "Chart" });

  await waitFor(() => {
    expect(chart.hasAttribute("disabled")).toBe(false);
  });

  return chart;
}

function reasonOf(button: HTMLElement): string | null | undefined {
  return document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent;
}

it("Chart at an uncharted waypoint updates the waypoint screen without a refetch", async () => {
  const spy = spyFetch(fixtureFetch(shipFixture(atAsteroid(recordedShip())), loadFixture("chart")));

  renderSt(
    <>
      <ShipScreen shipSymbol={SHIP_SYMBOL} />
      <WaypointScreen systemSymbol="X1-DG43" waypointSymbol={ASTEROID} />
    </>,
    spy.fetch,
  );

  const traits = await screen.findByRole("region", { name: "Traits" });

  expect(within(traits).getByText("Uncharted")).toBeTruthy();

  fireEvent.click(await enabledChart());

  expect(await screen.findByText(`Charted ${ASTEROID}`)).toBeTruthy();
  expect(await within(traits).findByText("Common Metal Deposits")).toBeTruthy();
  expect(within(traits).queryByText("Uncharted")).toBeNull();
  const chartedBy = screen.getByRole("link", { name: "PRJ-FX-XDKL258" });

  expect(chartedBy.getAttribute("href")).toBe("/spacetraders/agents/PRJ-FX-XDKL258");
  expect(chartedBy.parentElement?.textContent).toMatch(/^Charted by PRJ-FX-XDKL258 on .*2026/);
  expect(reasonOf(screen.getByRole("button", { name: "Chart" }))).toBe("Already charted");
  expect(spy.count("GET", ASTEROID_PATH)).toBe(1);
});

it("the system's waypoint list takes the charted waypoint in place", async () => {
  // The recorded list has BE5F charted by COSMIC: the response's waypoint replaces it.
  renderSt(
    <>
      <ShipScreen shipSymbol={SHIP_SYMBOL} />
      <ListedChart />
    </>,
    fixtureFetch(
      shipFixture(atAsteroid(recordedShip())),
      loadFixture("system-waypoints"),
      loadFixture("chart"),
    ),
  );

  expect(await screen.findByText("listed by COSMIC")).toBeTruthy();

  fireEvent.click(await enabledChart());

  await waitFor(() => {
    expect(screen.getByText(/^listed by /).textContent).toBe(`listed by ${SURVEY_AGENT.id}`);
  });
});

it("Chart is disabled at a charted waypoint, with its reason", async () => {
  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(withStatus(recordedShip(), "DOCKED")), loadFixture("waypoint")),
  );

  const chart = await screen.findByRole("button", { name: "Chart" });

  await waitFor(() => {
    expect(reasonOf(chart)).toBe("Already charted");
  });
  expect(chart.hasAttribute("disabled")).toBe(true);
});

it("a refused Chart shows the server's message inline", async () => {
  const message = "Waypoint X1-DG43-BE5F is already charted.";

  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(atAsteroid(recordedShip())), loadFixture("chart"), [
      {
        method: "POST",
        path: `/my/ships/${SHIP_SYMBOL}/chart`,
        status: 400,
        body: { error: { code: 4230, message } },
      },
    ]),
  );

  fireEvent.click(await enabledChart());

  expect((await screen.findByRole("alert")).textContent).toBe(message);
});

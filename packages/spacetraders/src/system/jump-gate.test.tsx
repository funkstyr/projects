import { screen, waitFor, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { defaultKnownSystems } from "../galaxy/known-systems";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import type { Fixture } from "../test/fixture-fetch";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { recordedWaypoint, waypointFixture } from "../test/waypoint-fixtures";
import { WaypointScreen } from "./waypoint-screen";

const RESET = "2026-12-06";

const GATE = "/systems/X1-DG43/waypoints/X1-DG43-I58";

// fixtures/jump-gate.json is hand-built: the recorded gate X1-DG43-I58 (under construction),
// two connections and its materials.
function gateFetch(...more: Array<Fixture>) {
  return fixtureFetch(loadFixture("jump-gate"), ...more);
}

function renderGate(fetch: typeof globalThis.fetch): void {
  renderSt(<WaypointScreen systemSymbol="X1-DG43" waypointSymbol="X1-DG43-I58" />, fetch);
}

it("lists the systems the gate connects to, linked, and records them as known via a gate", async () => {
  saveAgent(defaultSessionStore(), {
    id: "PRJ-FX-XDKL258",
    token: "t",
    resetDate: RESET,
    wiped: false,
  });

  renderGate(gateFetch());

  const connections = await screen.findByRole("list", { name: "Connections" });

  const links = within(connections).getAllByRole("link");

  expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["X1-KV7", "/spacetraders/systems/X1-KV7"],
    ["X1-QZ2", "/spacetraders/systems/X1-QZ2"],
  ]);
  expect(within(connections).getAllByRole("listitem")[0]?.textContent).toBe(
    "X1-KV7 through X1-KV7-I52",
  );

  await waitFor(() => {
    expect(
      defaultKnownSystems().systems.toArray.map((row) => [row.id, row.resetDate, row.reasons]),
    ).toEqual([
      ["X1-KV7", RESET, ["gate"]],
      ["X1-QZ2", RESET, ["gate"]],
    ]);
  });
});

it("an unfinished gate shows each material's progress and the total", async () => {
  renderGate(gateFetch());

  const construction = await screen.findByRole("region", { name: "Construction" });

  expect(await within(construction).findByText("1 of 3 materials delivered")).toBeTruthy();

  const fabMats = within(construction).getByRole("meter", { name: "FAB_MATS" });

  expect(fabMats.getAttribute("aria-valuenow")).toBe("1200");
  expect(fabMats.getAttribute("aria-valuemax")).toBe("4000");
  expect(within(construction).getByText("1200/4000")).toBeTruthy();
});

it("a finished gate shows no construction", async () => {
  const finished = waypointFixture({
    ...recordedWaypoint("jump-gate"),
    isUnderConstruction: false,
  });

  renderGate(gateFetch(finished));

  await screen.findByRole("list", { name: "Connections" });

  expect(screen.queryByRole("region", { name: "Construction" })).toBeNull();
});

it("a gate whose connections fail to load says so", async () => {
  renderGate(
    gateFetch([{ method: "GET", path: `${GATE}/jump-gate`, status: 500, body: { error: {} } }]),
  );

  expect(await screen.findByText("Connections unavailable")).toBeTruthy();
});

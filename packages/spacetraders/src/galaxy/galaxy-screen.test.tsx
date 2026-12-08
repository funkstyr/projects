import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import type { OnSearch } from "../test/render-st";
import { recordedShips } from "../test/ship-fixtures";
import { GalaxyScreen } from "./galaxy-screen";
import { defaultKnownSystems, knowSystems } from "./known-systems";

const RESET = "2026-12-06";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: RESET, wiped: false };

// The recorded fleet as the Galaxy asks for it (limit 20, page 1): both ships in X1-DG43.
const myShips: Fixture = [
  {
    method: "GET",
    path: "/my/ships?page=1&limit=20",
    status: 200,
    body: { data: recordedShips(), meta: { total: 2, page: 1, limit: 20 } },
  },
];

function galaxyFetch() {
  return fixtureFetch(loadFixture("my-agent"), myShips, loadFixture("systems"));
}

function rows(): Array<Array<string>> {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    );
}

async function lookUp(symbol: string): Promise<void> {
  fireEvent.input(await screen.findByRole("textbox", { name: "System symbol" }), {
    target: { value: symbol },
  });
  fireEvent.click(screen.getByRole("button", { name: "Look up" }));
}

it("lists the HQ system (where the ships are) with its details, linked to its screen", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<GalaxyScreen />, galaxyFetch());

  await waitFor(() => {
    expect(rows()).toEqual([
      ["X1-DG43", "ORANGE_STAR", "X1", "-4210, 7310", "94", "0", "Yes", "HQ, Ship"],
    ]);
  });

  expect(screen.getByRole("link", { name: "X1-DG43" }).getAttribute("href")).toBe(
    "/spacetraders/systems/X1-DG43",
  );
});

it("looking up a system adds it, with its distance from HQ", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<GalaxyScreen />, galaxyFetch());

  await screen.findByRole("link", { name: "X1-DG43" });
  await lookUp("x1-kv7");

  await waitFor(() => {
    expect(rows()).toContainEqual([
      "X1-KV7",
      "RED_STAR",
      "X1",
      "-4510, 7710",
      "2",
      "500",
      "",
      "Looked up",
    ]);
  });
  expect(screen.getByText("Added X1-KV7.").tagName).toBe("OUTPUT");
});

it("looking up a system that doesn't exist says so and adds nothing", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<GalaxyScreen />, galaxyFetch());

  await screen.findByRole("link", { name: "X1-DG43" });
  await lookUp("X1-NOPE");

  expect((await screen.findByRole("alert")).textContent).toBe("No system X1-NOPE.");
  expect(defaultKnownSystems().systems.toArray.map((row) => row.id)).toEqual(["X1-DG43"]);
});

it("filters by My ships, kept in the URL", async () => {
  saveAgent(defaultSessionStore(), agent);
  knowSystems(defaultKnownSystems(), RESET, ["X1-KV7"], "lookup");

  const onSearch = vi.fn<OnSearch>();

  renderSt(<GalaxyScreen />, galaxyFetch(), { onSearch });

  await waitFor(() => {
    expect(rows()).toHaveLength(2);
  });

  const mine = screen.getByRole("group", { name: "My ships" });

  fireEvent.click(within(mine).getByRole("button", { name: "No ships 1" }));

  await waitFor(() => {
    expect(rows().map((cells) => cells[0])).toEqual(["X1-KV7"]);
  });
  expect(onSearch).toHaveBeenLastCalledWith({ "galaxy.ships": "no" }, { replace: false });
});

it("another reset's systems aren't listed", async () => {
  saveAgent(defaultSessionStore(), agent);
  knowSystems(defaultKnownSystems(), "2026-11-01", ["X1-KV7"], "lookup");

  renderSt(<GalaxyScreen />, galaxyFetch());

  await screen.findByRole("link", { name: "X1-DG43" });

  expect(rows().map((cells) => cells[0])).toEqual(["X1-DG43"]);
});

it("looking up a system already listed says so", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<GalaxyScreen />, galaxyFetch());

  await screen.findByRole("link", { name: "X1-DG43" });
  await lookUp("X1-DG43");

  expect(await screen.findByText("X1-DG43 is already listed.")).toBeTruthy();
  expect(rows()[0]?.[7]).toBe("HQ, Ship, Looked up");
});

it("the map draws what the table lists: the HQ and the system your ships are in", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<GalaxyScreen />, galaxyFetch());

  const legend = await screen.findByRole("list", { name: "Legend" });

  expect(
    within(legend)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Known systems (1)", "HQ (X1-DG43)", "Your ships (1 system)"]);
  expect(rows()[0]?.[6]).toBe("Yes");
  expect(rows()[0]?.[7]).toContain("HQ");
});

it("a system known through a jump gate is listed as Via gate", async () => {
  saveAgent(defaultSessionStore(), agent);
  knowSystems(defaultKnownSystems(), RESET, ["X1-QZ2"], "gate");

  renderSt(<GalaxyScreen />, galaxyFetch());

  await waitFor(() => {
    expect(
      rows()
        .find((cells) => cells[0] === "X1-QZ2")
        ?.at(-1),
    ).toBe("Via gate");
  });
});

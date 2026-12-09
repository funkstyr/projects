import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { GATE as GATE_SYMBOL, jumpArrival, JUMP_TIME, shipAtGate } from "./asteroid";
import { AGENT_SYMBOL, replayFixtures, test } from "./replay";

const GATE = GATE_SYMBOL;

const SHIP = `${AGENT_SYMBOL}-1`;

// The recorded system's jump gate, under construction (hand-built jump-gate fixture): its two
// connections linked, its materials' progress; the connected systems then in the Galaxy as Via gate.
test("a jump gate lists its connections and construction, and the Galaxy knows them", async ({
  page,
}) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships", "jump-gate", "systems"]);

  await page.goto(`spacetraders/systems/X1-DG43/${GATE}`);

  await expect(page.getByRole("heading", { name: GATE, level: 1 })).toBeVisible();

  const connections = page.getByRole("list", { name: "Connections" });

  await expect(connections.getByRole("link")).toHaveText(["X1-KV7", "X1-QZ2"]);

  const construction = page.getByRole("region", { name: "Construction" });

  await expect(construction).toContainText("1 of 3 materials delivered");
  await expect(construction.getByRole("meter", { name: "FAB_MATS" })).toBeVisible();

  await expectNoSeriousA11yViolations(page, "SpaceTraders jump gate");

  await page
    .getByRole("navigation", { name: "SpaceTraders" })
    .getByRole("link", { name: "Galaxy" })
    .click();

  await expect(page.getByRole("row").filter({ hasText: "X1-QZ2" })).toContainText("Via gate");
  await expect(page.getByRole("row").filter({ hasText: "X1-KV7" })).toContainText("Via gate");

  await page.goBack();
  await connections.getByRole("link", { name: "X1-KV7" }).click();
  await expect(page).toHaveURL(/\/spacetraders\/systems\/X1-KV7$/);
  // The connected system's page, its waypoints answered by the systems fixture.
  await expect(page.getByRole("heading", { name: "X1-KV7", level: 1 })).toBeVisible();
});

// At the gate: Navigate offers a jump to each connection; jumping to X1-KV7 moves the ship there
// (the hand-built jump fixture) and starts its cooldown, so the next jump waits it out.
test("a ship at the gate jumps to a connected system", async ({ page }) => {
  await page.clock.install({ time: JUMP_TIME });
  await replayFixtures(
    page,
    ["status", "my-agent", "jump-gate", "system-waypoints", "jump", "systems"],
    {
      extra: [...shipAtGate(), ...jumpArrival()],
    },
  );

  await page.goto(`spacetraders/fleet/${SHIP}`);

  await page.getByRole("button", { name: "Navigate" }).click();

  const dialog = page.getByRole("dialog");

  await dialog.getByRole("combobox", { name: "Jump to" }).click();
  await expect(page.getByRole("option", { name: /through/ })).toHaveText([
    "X1-KV7 through X1-KV7-I52",
    "X1-QZ2 through X1-QZ2-I52",
  ]);
  await page.getByRole("option", { name: "X1-KV7 through X1-KV7-I52" }).click();

  const posted = page.waitForRequest((request) => request.url().endsWith(`/my/ships/${SHIP}/jump`));

  await dialog.getByRole("button", { name: "Jump" }).click();

  expect((await posted).postDataJSON()).toEqual({ waypointSymbol: "X1-KV7-I52" });
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "X1-KV7-I52" })).toBeVisible();

  // The jump's 100 s cooldown: Navigate there offers no jump (X1-KV7-I52 is a gate) until it ends.
  await page.getByRole("button", { name: "Navigate" }).click();
  await expect(dialog.getByText("Cooling down")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Jump" })).toBeDisabled();
});

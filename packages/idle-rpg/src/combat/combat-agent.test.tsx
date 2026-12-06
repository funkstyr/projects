import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createAgent } from "@projects/core-ui/ui-agent";

import { emptySave, startFight } from "../engine/engine";
import { IdleRpgApp } from "../idle-rpg-app";
import { xpForLevel } from "../progression/xp-curve";
import { createSaveStore, writeSave } from "../store/save-store";

const agent = createAgent();

// A novice kills a Field rat in 6667 ms, for 6 Melee XP.
const RAT_KILL_MS = 6667;
const RAT_MELEE_XP = 6;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function entry(label: string) {
  return agent.snapshot().find((e) => !e.offPage && e.label === label);
}

test("an agent picks a Food, fights a Field rat and reads its Melee level rise", async () => {
  const store = createSaveStore("idle-rpg-test-fight");

  writeSave(store, emptySave(), {
    ...emptySave(),
    items: { "cooked-shrimp": 3, "cooked-trout": 100 },
  });

  render(<IdleRpgApp store={store} />);

  await advance(20);

  const opened = await agent.act({
    steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }],
  });

  expect(opened.error?.message).toBeUndefined();

  await advance(20);

  const picked = await agent.act({
    steps: [{ ref: "Food", action: "setValue", args: ["cooked-trout"] }],
  });

  expect(picked.error?.message).toBeUndefined();

  await advance(20);

  const fought = await agent.act({ steps: [{ ref: "Fight Field rat", action: "press" }] });

  expect(fought.error?.message).toBeUndefined();

  const kills = Math.ceil(xpForLevel(2) / RAT_MELEE_XP);

  await advance(kills * RAT_KILL_MS);

  expect(entry("Melee level")?.["value"]).toBe(2);
  expect(entry("Active Action: Fight Field rat")).toBeDefined();
  expect(entry("Cooked trout in inventory")?.["value"]).toBe(100 - kills);
  expect(entry("Cooked shrimp in inventory")?.["value"]).toBe(3);
});

test("a Fight with none of the picked Food is refused, with the reason", async () => {
  render(<IdleRpgApp store={createSaveStore("idle-rpg-test-no-food")} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);

  const fight = screen.getByRole("button", { name: "Fight Field rat" });

  expect(fight.getAttribute("aria-disabled")).toBe("true");
  expect(fight.getAttribute("aria-describedby")).toBe(
    screen.getByText("Not enough Cooked shrimp").id,
  );
});

test("until the player picks one, a Fight eats the weakest Food held", async () => {
  const store = createSaveStore("idle-rpg-test-default-food");

  writeSave(store, emptySave(), { ...emptySave(), items: { "cooked-trout": 10 } });

  render(<IdleRpgApp store={store} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);

  const fought = await agent.act({ steps: [{ ref: "Fight Field rat", action: "press" }] });

  expect(fought.error?.message).toBeUndefined();

  await advance(RAT_KILL_MS);

  expect(entry("Cooked trout in inventory")?.["value"]).toBe(9);
});

test("after a reload, the Food picker shows the running Fight's Food", async () => {
  const store = createSaveStore("idle-rpg-test-running-food");
  const holding = { ...emptySave(), items: { "cooked-shrimp": 10, "cooked-trout": 10 } };

  writeSave(store, emptySave(), startFight(holding, "field-rat", "cooked-trout", Date.now()));

  render(<IdleRpgApp store={store} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);

  expect(entry("Food")?.["value"]).toBe("cooked-trout");
});

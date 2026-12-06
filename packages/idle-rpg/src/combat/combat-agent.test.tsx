import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createAgent } from "@projects/core-ui/ui-agent";

import { emptySave, startFight } from "../engine/engine";
import { IdleRpgApp } from "../idle-rpg-app";
import { xpForLevel } from "../progression/xp-curve";
import { createSaveStore, writeSave } from "../store/save-store";

const agent = createAgent();

// A novice kills a Field rat in 6667 ms, for 4 Melee XP.
const RAT_KILL_MS = 6667;
const RAT_MELEE_XP = 4;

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

// The text a button's aria-describedby points at: why it is refused.
function description(element: HTMLElement): string | null {
  const id = element.getAttribute("aria-describedby");

  return id === null ? null : (document.getElementById(id)?.textContent ?? null);
}

function entry(label: string) {
  return agent.snapshot().find((e) => !e.offPage && e.label === label);
}

test("an agent picks a Food, fights a Field rat and reads its Melee level rise and its drop", async () => {
  const store = createSaveStore("idle-rpg-test-fight");

  // One kill short of Melee Level 2, so a single kill shows the Level rise.
  writeSave(store, emptySave(), {
    ...emptySave(),
    xp: { ...emptySave().xp, melee: xpForLevel(2) - RAT_MELEE_XP },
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

  expect(entry("Melee level")?.["value"]).toBe(1);

  await advance(RAT_KILL_MS);

  expect(entry("Melee level")?.["value"]).toBe(2);
  expect(entry("Active Action: Fight Field rat")).toBeDefined();
  expect(entry("Cooked trout in inventory")?.["value"]).toBe(99);
  expect(entry("Bones in inventory")?.["value"]).toBe(1);
  expect(entry("Cooked shrimp in inventory")?.["value"]).toBe(3);
});

test("a Fight with none of the picked Food is refused, with the reason", async () => {
  render(<IdleRpgApp store={createSaveStore("idle-rpg-test-no-food")} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);

  const fight = screen.getByRole("button", { name: "Fight Field rat" });

  expect(fight.getAttribute("aria-disabled")).toBe("true");
  expect(description(fight)).toBe("Not enough Cooked shrimp");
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

test("at Level 1 a strong Mob's Fight is refused as Too strong, in the bronze Area tab", async () => {
  const store = createSaveStore("idle-rpg-test-too-strong");

  writeSave(store, emptySave(), { ...emptySave(), items: { "cooked-shrimp": 50 } });

  render(<IdleRpgApp store={store} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);

  expect(entry("Areas")?.["value"]).toBe("bronze");

  const ogre = screen.getByRole("button", { name: "Fight Hill ogre" });

  expect(ogre.getAttribute("aria-disabled")).toBe("true");
  expect(description(ogre)).toBe("Too strong");

  const refused = await agent.act({ steps: [{ ref: "Fight Hill ogre", action: "press" }] });

  await advance(20);

  expect(refused.ok).toBe(false);
  expect(entry("Active Action: Fight Hill ogre")).toBeUndefined();
});

test("each Mob card shows its time and Food per kill", async () => {
  render(<IdleRpgApp store={createSaveStore("idle-rpg-test-mob-card")} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);

  const rat = screen.getByRole("article", { name: "Field rat" });

  expect(within(rat).getByText("6.7 s")).toBeDefined();
  expect(within(rat).getByText("1 × Cooked shrimp per kill")).toBeDefined();
});

test("an agent sees the seven Area tabs in Tier order, opens Iron, sees its five Mobs and is refused a Cave troll as Too strong", async () => {
  const store = createSaveStore("idle-rpg-test-iron");

  writeSave(store, emptySave(), { ...emptySave(), items: { "cooked-shrimp": 50 } });

  render(<IdleRpgApp store={store} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);

  expect(entry("Areas")?.items?.map((item) => item.value)).toEqual([
    "bronze",
    "iron",
    "steel",
    "mithril",
    "adamant",
    "orichalcum",
    "starmetal",
  ]);

  await agent.act({ steps: [{ ref: "Areas", action: "setValue", args: ["iron"] }] });

  await advance(20);

  const iron = screen.getByRole("tabpanel", { name: "Iron" });

  const mobs = ["Cave spider", "Tunnel kobold", "Rust hound", "Rock crawler", "Cave troll"];

  expect(within(iron).getAllByRole("article")).toHaveLength(5);
  expect(mobs.filter((name) => within(iron).queryByRole("article", { name }) === null)).toEqual([]);

  const troll = screen.getByRole("button", { name: "Fight Cave troll" });

  expect(description(troll)).toBe("Too strong");

  const refused = await agent.act({ steps: [{ ref: "Fight Cave troll", action: "press" }] });

  expect(refused.ok).toBe(false);
});

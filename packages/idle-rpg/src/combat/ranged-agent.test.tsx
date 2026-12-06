import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createAgent } from "@projects/core-ui/ui-agent";

import { emptySave } from "../engine/engine";
import { IdleRpgApp } from "../idle-rpg-app";
import { xpForLevel } from "../progression/xp-curve";
import { createSaveStore, writeSave } from "../store/save-store";

const agent = createAgent();

// A novice with an oak bow kills a Field rat in 2857 ms, loosing two arrows, for 4 Ranged XP.
const RAT_KILL_MS = 2857;
const RAT_RANGED_XP = 4;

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

async function openCombat(items: Record<string, number>, rangedXp = 0) {
  const store = createSaveStore("idle-rpg-test-ranged");

  writeSave(store, emptySave(), {
    ...emptySave(),
    xp: { ...emptySave().xp, ranged: rangedXp },
    items,
  });

  render(<IdleRpgApp store={store} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);
}

test("an agent equips an oak bow, picks bronze arrows, fights a Field rat and reads Ranged rise", async () => {
  // One kill short of Ranged Level 2, so a single kill shows the Level rise.
  await openCombat(
    { "oak-bow": 1, "bronze-arrows": 10, "iron-arrows": 4, "cooked-shrimp": 10 },
    xpForLevel(2) - RAT_RANGED_XP,
  );

  expect(entry("Ammunition")).toBeUndefined();

  const equipped = await agent.act({ steps: [{ ref: "Equip Oak bow", action: "press" }] });

  expect(equipped.error?.message).toBeUndefined();

  await advance(20);

  expect(entry("Ammunition")).toBeDefined();

  const picked = await agent.act({
    steps: [{ ref: "Ammunition", action: "setValue", args: ["bronze-arrows"] }],
  });

  expect(picked.error?.message).toBeUndefined();

  await advance(20);

  const fought = await agent.act({ steps: [{ ref: "Fight Field rat", action: "press" }] });

  expect(fought.error?.message).toBeUndefined();
  expect(entry("Ranged level")?.["value"]).toBe(1);

  await advance(RAT_KILL_MS);

  expect(entry("Ranged level")?.["value"]).toBe(2);
  expect(entry("Melee level")?.["value"]).toBe(1);
  expect(entry("Active Action: Fight Field rat")).toBeDefined();
  expect(entry("Bronze arrows in inventory")?.["value"]).toBe(8);
  expect(entry("Iron arrows in inventory")?.["value"]).toBe(4);
});

test("each Mob card shows the arrows a kill fires", async () => {
  await openCombat({ "oak-bow": 1, "bronze-arrows": 10, "cooked-shrimp": 10 });

  await agent.act({ steps: [{ ref: "Equip Oak bow", action: "press" }] });

  await advance(20);

  const rat = screen.getByRole("article", { name: "Field rat" });

  expect(rat.textContent).toContain("2 × Bronze arrows per kill");
});

test("a Ranged Fight with too few arrows for one kill is refused, with the reason", async () => {
  await openCombat({ "oak-bow": 1, "bronze-arrows": 1, "cooked-shrimp": 10 });

  await agent.act({ steps: [{ ref: "Equip Oak bow", action: "press" }] });

  await advance(20);

  const fight = screen.getByRole("button", { name: "Fight Field rat" });

  expect(fight.getAttribute("aria-disabled")).toBe("true");
  expect(description(fight)).toBe("Not enough Bronze arrows");
});

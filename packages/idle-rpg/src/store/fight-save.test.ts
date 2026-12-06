import { afterEach, expect, test } from "vitest";

import { emptySave, startAction, startFight } from "../engine/engine";
import type { Save } from "../engine/engine";
import { equip } from "../engine/equipment";
import { xpForLevel } from "../progression/xp-curve";
import { snapshotOf } from "./save-schema";
import { writeSealed } from "./save-seal";
import { createSaveStore, readMeta, readSave, replaceSave, writeSave } from "./save-store";
import { parseSnapshot, toSnapshot } from "./snapshot";

const T0 = 1_000_000;

const COMBAT = new Set(["melee", "ranged", "defence", "stamina"]);

afterEach(() => {
  localStorage.clear();
});

function fighting(name: string): Save {
  const store = createSaveStore(name);
  const holding = { ...emptySave(), items: { "cooked-shrimp": 5 } };
  const save = startFight(holding, "field-rat", "cooked-shrimp", T0);

  writeSave(store, emptySave(), save);

  return save;
}

test("a running Fight survives a reload, with its Food", () => {
  const save = fighting("fight-reload");

  expect(readSave(createSaveStore("fight-reload"))).toEqual(save);
});

test.each([
  ["cave-spider", 15],
  ["star-wisp", 90],
] as const)("a Fight against a %s survives a reload, and its seal still holds", (mob, level) => {
  const store = createSaveStore(`fight-${mob}`);
  const xp = xpForLevel(level);

  const veteran: Save = {
    ...emptySave(),
    xp: { ...emptySave().xp, melee: xp, defence: xp, stamina: xp },
    items: { "cooked-shrimp": 500 },
  };

  const save = startFight(veteran, mob, "cooked-shrimp", T0);

  expect(save.activeAction).toMatchObject({ mob });

  writeSave(store, emptySave(), save);

  expect(readSave(createSaveStore(`fight-${mob}`))).toEqual(save);
  expect(parseSnapshot(JSON.stringify(toSnapshot(store))).activeAction).toMatchObject({ mob });
});

test("starting an Action over a running Fight replaces it, and a reload agrees", () => {
  const store = createSaveStore("fight-to-action");
  const holding = { ...emptySave(), items: { "cooked-shrimp": 5 } };
  const fight = startFight(holding, "field-rat", "cooked-shrimp", T0);

  writeSave(store, emptySave(), fight);

  const mining = startAction(readSave(store), "mine-copper-ore", T0 + 1000);

  writeSave(store, readSave(store), mining);

  expect(readSave(store)).toEqual(mining);
  expect(readSave(createSaveStore("fight-to-action"))).toEqual(mining);
});

test("starting a Fight over a running Action replaces it, and a reload agrees", () => {
  const store = createSaveStore("action-to-fight");
  const holding = { ...emptySave(), items: { "cooked-shrimp": 5 } };
  const mining = startAction(holding, "mine-copper-ore", T0);

  writeSave(store, emptySave(), mining);

  const fight = startFight(readSave(store), "field-rat", "cooked-shrimp", T0 + 1000);

  writeSave(store, readSave(store), fight);

  expect(readSave(store)).toEqual(fight);
  expect(readSave(createSaveStore("action-to-fight"))).toEqual(fight);
});

test("restoring a snapshot with an Action over a running Fight reads back the Action", () => {
  const source = createSaveStore("restore-source");
  const mining = startAction(emptySave(), "mine-copper-ore", T0);

  writeSave(source, emptySave(), mining);

  const snapshot = toSnapshot(source);

  fighting("restore-target");

  const target = createSaveStore("restore-target");

  replaceSave(target, snapshot);

  expect(readSave(target).activeAction).toEqual(mining.activeAction);
  expect(readSave(createSaveStore("restore-target")).activeAction).toEqual(mining.activeAction);
});

test("a running Fight survives a snapshot sent as JSON", () => {
  fighting("fight-snapshot");

  const snapshot = toSnapshot(createSaveStore("fight-snapshot"));

  expect(parseSnapshot(JSON.stringify(snapshot))).toEqual(snapshot);
});

test("a Fight's Food edited by hand is rolled back on load", () => {
  const save = fighting("fight-tamper");
  const key = "fight-tamper:active-action";

  localStorage.setItem(
    key,
    (localStorage.getItem(key) ?? "").replace("cooked-shrimp", "cooked-anglerfish"),
  );

  expect(readSave(createSaveStore("fight-tamper"))).toEqual(save);
});

test("a Save sealed before combat existed loads untouched, with the Combat Skills at 0 XP", () => {
  const store = createSaveStore("pre-combat");
  const save = { ...emptySave(), xp: { ...emptySave().xp, mining: 40 } };

  writeSave(store, emptySave(), save);

  const current = snapshotOf(save, readMeta(store));
  const old = { ...current, skills: current.skills.filter((row) => !COMBAT.has(row.id)) };

  replaceSave(store, old);

  writeSealed("pre-combat:sealed", old);

  const loaded = readSave(createSaveStore("pre-combat"));

  expect(loaded).toEqual(save);
  expect([loaded.xp.melee, loaded.xp.defence, loaded.xp.stamina]).toEqual([0, 0, 0]);
});

function rangedFight(name: string): Save {
  const store = createSaveStore(name);

  const archer = equip(
    { ...emptySave(), items: { "oak-bow": 1, "bronze-arrows": 20, "cooked-shrimp": 5 } },
    "oak-bow",
    T0,
  );

  const save = startFight(archer, "field-rat", "cooked-shrimp", T0, "bronze-arrows");

  writeSave(store, emptySave(), save);

  return save;
}

test("a Ranged Fight's Ammunition survives a reload and a snapshot sent as JSON", () => {
  const save = rangedFight("ranged-reload");

  expect(save.activeAction).toMatchObject({ ammo: "bronze-arrows" });
  expect(readSave(createSaveStore("ranged-reload"))).toEqual(save);

  const snapshot = toSnapshot(createSaveStore("ranged-reload"));

  expect(parseSnapshot(JSON.stringify(snapshot))).toEqual(snapshot);
});

test("a Fight's Ammunition edited by hand is rolled back on load", () => {
  const save = rangedFight("ammo-tamper");
  const key = "ammo-tamper:active-action";

  localStorage.setItem(
    key,
    (localStorage.getItem(key) ?? "").replace("bronze-arrows", "starmetal-arrows"),
  );

  expect(readSave(createSaveStore("ammo-tamper"))).toEqual(save);
});

test("Ammunition that isn't Ammunition is refused by the snapshot schema", () => {
  rangedFight("ammo-invalid");

  const snapshot = toSnapshot(createSaveStore("ammo-invalid"));
  const json = JSON.stringify(snapshot).replace('"ammo":"bronze-arrows"', '"ammo":"oak-log"');

  expect(json).not.toBe(JSON.stringify(snapshot));
  expect(() => parseSnapshot(json)).toThrow("Invalid Save snapshot");
});

test("a Save sealed before Ranged and Magic, with a running Fight, loads unchanged as a Melee Fight", () => {
  const store = createSaveStore("pre-ranged");

  const save = startFight(
    { ...emptySave(), items: { "cooked-shrimp": 5 } },
    "field-rat",
    "cooked-shrimp",
    T0,
  );

  writeSave(store, emptySave(), save);

  const current = snapshotOf(save, readMeta(store));

  const old = {
    ...current,
    skills: current.skills.filter((row) => row.id !== "ranged" && row.id !== "magic"),
  };

  replaceSave(store, old);

  writeSealed("pre-ranged:sealed", old);

  const loaded = readSave(createSaveStore("pre-ranged"));

  expect(loaded).toEqual(save);
  expect(loaded.activeAction).not.toHaveProperty("ammo");
  expect([loaded.xp.ranged, loaded.xp.magic]).toEqual([0, 0]);
});

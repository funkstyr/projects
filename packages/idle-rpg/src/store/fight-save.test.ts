import { afterEach, expect, test } from "vitest";

import { emptySave, startAction, startFight } from "../engine/engine";
import type { Save } from "../engine/engine";
import { snapshotOf } from "./save-schema";
import { writeSealed } from "./save-seal";
import { createSaveStore, readMeta, readSave, replaceSave, writeSave } from "./save-store";
import { parseSnapshot, toSnapshot } from "./snapshot";

const T0 = 1_000_000;

const COMBAT = new Set(["melee", "defence", "stamina"]);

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

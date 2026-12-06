import { afterEach, expect, test } from "vitest";

import { emptySave } from "../engine/engine";
import type { Save } from "../engine/engine";
import { snapshotOf } from "./save-schema";
import { writeSealed } from "./save-seal";
import { createSaveStore, readMeta, readSave, replaceSave, writeSave } from "./save-store";
import { fromSnapshot, parseSnapshot, toSnapshot } from "./snapshot";

afterEach(() => {
  localStorage.clear();
});

const wearing = (save: Save): Save => ({
  ...save,
  items: { "bronze-sword": 1 },
  equipment: { "main-hand": "bronze-sword", head: "bronze-helmet" },
});

test("a fresh Save has every Equipment Slot empty", () => {
  expect(readSave(createSaveStore("fresh")).equipment).toEqual({});
});

test("equipped Gear survives a reload", () => {
  const store = createSaveStore("equip-reload");
  const save = wearing(readSave(store));

  writeSave(store, readSave(store), save);

  expect(readSave(createSaveStore("equip-reload"))).toEqual(save);
});

test("unequipping a slot survives a reload", () => {
  const store = createSaveStore("unequip-reload");
  const worn = wearing(readSave(store));

  writeSave(store, readSave(store), worn);
  writeSave(store, worn, { ...worn, equipment: { head: "bronze-helmet" } });

  expect(readSave(createSaveStore("unequip-reload")).equipment).toEqual({ head: "bronze-helmet" });
});

test("equipped Gear round-trips through a snapshot sent as JSON", () => {
  const source = createSaveStore("equip-source");
  const save = wearing(readSave(source));

  writeSave(source, readSave(source), save);

  const target = createSaveStore("equip-target");

  fromSnapshot(target, parseSnapshot(JSON.stringify(toSnapshot(source))));

  expect(readSave(target)).toEqual(save);
});

test("a hand-edited slot is rolled back on load", () => {
  const store = createSaveStore("slot-edit");
  const save = wearing(readSave(store));

  writeSave(store, readSave(store), save);

  const raw = localStorage.getItem("slot-edit:equipment") ?? "";

  expect(raw).toContain("bronze-sword");

  localStorage.setItem("slot-edit:equipment", raw.replace("bronze-sword", "starmetal-sword"));

  expect(readSave(createSaveStore("slot-edit"))).toEqual(save);
});

test("a snapshot with Gear in the wrong slot is refused", () => {
  const snapshot = {
    ...snapshotOf(emptySave(), { saveId: crypto.randomUUID(), revision: 0 }),
    equipment: [{ slot: "head", item: "bronze-sword" }],
  };

  expect(() => parseSnapshot(JSON.stringify(snapshot))).toThrow("Invalid Save snapshot");
});

test("a Save from before combat loads with every slot empty", () => {
  const store = createSaveStore("pre-combat");
  const save = { ...readSave(store), xp: { ...emptySave().xp, mining: 40 } };

  writeSave(store, readSave(store), save);

  const { equipment: _none, ...old } = snapshotOf(readSave(store), readMeta(store));

  replaceSave(store, old);
  localStorage.removeItem("pre-combat:equipment");
  writeSealed("pre-combat:sealed", old);

  expect(readSave(createSaveStore("pre-combat"))).toEqual(save);
});

// Every slot this slice added, each holding its smithed piece.
const NEW_SLOTS: Save["equipment"] = {
  "off-hand": "bronze-dagger",
  shoulders: "bronze-shoulders",
  wrists: "bronze-wrists",
  boots: "bronze-boots",
};

test("the new slots survive a reload and a snapshot sent as JSON", () => {
  const store = createSaveStore("new-slots");
  const save = { ...readSave(store), equipment: NEW_SLOTS };

  writeSave(store, readSave(store), save);

  expect(readSave(createSaveStore("new-slots"))).toEqual(save);

  const target = createSaveStore("new-slots-target");

  fromSnapshot(target, parseSnapshot(JSON.stringify(toSnapshot(store))));

  expect(readSave(target).equipment).toEqual(NEW_SLOTS);
});

test("a hand-edited new slot is rolled back on load", () => {
  const store = createSaveStore("new-slot-edit");
  const save = { ...readSave(store), equipment: NEW_SLOTS };

  writeSave(store, readSave(store), save);

  const raw = localStorage.getItem("new-slot-edit:equipment") ?? "";

  expect(raw).toContain("bronze-boots");

  localStorage.setItem("new-slot-edit:equipment", raw.replace("bronze-boots", "starmetal-boots"));

  expect(readSave(createSaveStore("new-slot-edit"))).toEqual(save);
});

test("a Save sealed with five slots loads with the new ones empty", () => {
  const store = createSaveStore("five-slots");

  const save: Save = {
    ...readSave(store),
    equipment: { "main-hand": "bronze-sword", legs: "bronze-legs" },
  };

  writeSave(store, readSave(store), save);
  writeSealed("five-slots:sealed", snapshotOf(save, readMeta(store)));

  const loaded = readSave(createSaveStore("five-slots"));

  expect(loaded).toEqual(save);
  expect(loaded.equipment.boots).toBeUndefined();
});

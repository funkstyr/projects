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

const rolled = (save: Save): Save => ({ ...save, dropCounter: save.dropCounter + 12 });

// The stored JSON with every drop field removed, as a Save written before drops had them.
// The drop fields always follow other keys, so each sits behind a comma.
function withoutDrops(text: string): string {
  return text.replaceAll(/,"drop(?:Seed|Counter)":\d+/g, "");
}

function tamper(key: string, from: RegExp, to: string): void {
  const raw = localStorage.getItem(key) ?? "";

  expect(raw).toMatch(from);

  localStorage.setItem(key, raw.replace(from, to));
}

test("a fresh Save gets its own drop seed, made on the device", () => {
  const first = readSave(createSaveStore("fresh-a"));
  const second = readSave(createSaveStore("fresh-b"));

  expect(first.dropSeed).not.toBe(second.dropSeed);
  expect(first.dropCounter).toBe(0);
});

test("the drop seed and counter survive a reload", () => {
  const store = createSaveStore("drops-reload");
  const save = rolled(readSave(store));

  writeSave(store, readSave(store), save);

  expect(readSave(createSaveStore("drops-reload"))).toEqual(save);
});

test("the drop seed and counter round-trip through a snapshot sent as JSON", () => {
  const source = createSaveStore("drops-source");
  const save = rolled(readSave(source));

  writeSave(source, readSave(source), save);

  const target = createSaveStore("drops-target");

  fromSnapshot(target, parseSnapshot(JSON.stringify(toSnapshot(source))));

  expect(readSave(target)).toEqual(save);
});

test("a hand-edited drop seed is rolled back on load", () => {
  const save = readSave(createSaveStore("seed-edit"));

  tamper("seed-edit:meta", /"dropSeed":\d+/, '"dropSeed":1');

  expect(readSave(createSaveStore("seed-edit"))).toEqual(save);
});

test("a hand-edited drop counter is rolled back on load", () => {
  const store = createSaveStore("counter-edit");
  const save = rolled(readSave(store));

  writeSave(store, readSave(store), save);

  tamper("counter-edit:meta", /"dropCounter":\d+/, '"dropCounter":0');

  expect(readSave(createSaveStore("counter-edit"))).toEqual(save);
});

test("a Save from before drops loads untouched and gets a lasting drop seed", () => {
  const store = createSaveStore("pre-drops");
  const save = { ...emptySave(), xp: { ...emptySave().xp, mining: 40 } };

  writeSave(store, readSave(store), { ...save, dropSeed: readSave(store).dropSeed });

  const old = parseSnapshot(
    withoutDrops(JSON.stringify(snapshotOf(readSave(store), readMeta(store)))),
  );

  expect(old.dropSeed).toBeUndefined();

  replaceSave(store, old);
  localStorage.setItem(
    "pre-drops:meta",
    withoutDrops(localStorage.getItem("pre-drops:meta") ?? ""),
  );
  writeSealed("pre-drops:sealed", old);

  expect(localStorage.getItem("pre-drops:meta")).not.toContain("drop");

  const loaded = readSave(createSaveStore("pre-drops"));

  expect(loaded.xp).toEqual(save.xp);
  expect(Number.isInteger(loaded.dropSeed)).toBe(true);
  expect(loaded.dropCounter).toBe(0);
  expect(readSave(createSaveStore("pre-drops")).dropSeed).toBe(loaded.dropSeed);
});

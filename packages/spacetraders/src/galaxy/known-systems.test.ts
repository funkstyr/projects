import { expect, it } from "vitest";

import { memoryStorage } from "@projects/local-store/browser-storage";

import { createKnownSystems, knowSystems, systemsUnder } from "./known-systems";

const RESET = "2026-12-06";

it("each source adds a system once, its reasons merged in a fixed order", () => {
  const known = createKnownSystems(memoryStorage());

  knowSystems(known, RESET, ["X1-A", "X1-B"], "ship");
  knowSystems(known, RESET, ["X1-A"], "hq");
  knowSystems(known, RESET, ["X1-A"], "ship");

  expect(systemsUnder(known.systems.toArray, RESET)).toEqual([
    { id: "X1-A", resetDate: RESET, reasons: ["hq", "ship"] },
    { id: "X1-B", resetDate: RESET, reasons: ["ship"] },
  ]);
});

it("another reset's rows are left out of reads and dropped on the next write", () => {
  const known = createKnownSystems(memoryStorage());

  knowSystems(known, "2026-11-01", ["X1-OLD"], "hq");

  expect(systemsUnder(known.systems.toArray, RESET)).toEqual([]);

  knowSystems(known, RESET, ["X1-NEW"], "lookup");

  expect(known.systems.toArray.map((row) => row.id)).toEqual(["X1-NEW"]);
});

it("knowing what's already known writes nothing", () => {
  const known = createKnownSystems(memoryStorage());

  knowSystems(known, RESET, ["X1-A"], "opened");

  const before = known.systems.toArray;

  knowSystems(known, RESET, ["X1-A", "X1-A"], "opened");
  knowSystems(known, RESET, [], "ship");

  expect(known.systems.toArray).toEqual(before);
  expect(known.systems.toArray[0]).toBe(before[0]);
});

it("survives a reload from the same storage", () => {
  const storage = memoryStorage();

  knowSystems(createKnownSystems(storage), RESET, ["X1-A"], "opened");

  expect(systemsUnder(createKnownSystems(storage).systems.toArray, RESET)).toEqual([
    { id: "X1-A", resetDate: RESET, reasons: ["opened"] },
  ]);
});

import { describe, expect, it } from "vitest";

import type { Ship, ShipModule, ShipMount, WaypointType } from "@projects/spacetraders-api/query";

import { recordedShip, withStatus } from "../test/ship-fixtures";
import { actionBlock, refineProducts, shipCapabilities } from "./ship-capabilities";

function mount(symbol: ShipMount["symbol"]): ShipMount {
  return { symbol, name: symbol, description: "", strength: 1, requirements: {} };
}

function module(symbol: ShipModule["symbol"]): ShipModule {
  return { symbol, name: symbol, description: "", requirements: {} };
}

function fitted(
  mounts: Array<ShipMount["symbol"]>,
  modules: Array<ShipModule["symbol"]> = [],
): Ship {
  return { ...recordedShip(), mounts: mounts.map(mount), modules: modules.map(module) };
}

// In orbit at a waypoint of `type`, with `units` of a 40-unit hold used.
function at(ship: Ship, type: WaypointType, units = 0): Ship {
  const inOrbit = withStatus(ship, "IN_ORBIT");
  const here = { ...inOrbit.nav.route.destination, symbol: inOrbit.nav.waypointSymbol, type };

  return {
    ...inOrbit,
    nav: { ...inOrbit.nav, route: { ...inOrbit.nav.route, destination: here } },
    cargo: { ...inOrbit.cargo, capacity: 40, units },
  };
}

describe("shipCapabilities", () => {
  it("maps each mining mount to its action, every tier", () => {
    expect(shipCapabilities(fitted(["MOUNT_SURVEYOR_I"]))).toEqual(["survey"]);
    expect(shipCapabilities(fitted(["MOUNT_MINING_LASER_III"]))).toEqual(["extract"]);
    expect(shipCapabilities(fitted(["MOUNT_GAS_SIPHON_II"]))).toEqual(["siphon"]);
  });

  it("maps a refinery module to Refine; other mounts and modules to nothing", () => {
    expect(shipCapabilities(fitted([], ["MODULE_ORE_REFINERY_I"]))).toEqual(["refine"]);
    expect(
      shipCapabilities(fitted(["MOUNT_SENSOR_ARRAY_I", "MOUNT_TURRET_I"], ["MODULE_CARGO_HOLD_I"])),
    ).toEqual([]);
  });

  it("lists each capability once, in a fixed order", () => {
    expect(
      shipCapabilities(
        fitted([
          "MOUNT_GAS_SIPHON_I",
          "MOUNT_MINING_LASER_I",
          "MOUNT_MINING_LASER_II",
          "MOUNT_SURVEYOR_I",
        ]),
      ),
    ).toEqual(["survey", "extract", "siphon"]);
  });

  it("the recorded command ship surveys, extracts and siphons; the satellite does nothing", () => {
    expect(shipCapabilities(recordedShip())).toEqual(["survey", "extract", "siphon"]);
  });
});

describe("refineProducts", () => {
  it("an ore refinery makes metals, a fuel refinery FUEL; none without a refinery", () => {
    expect(refineProducts(fitted([], ["MODULE_ORE_REFINERY_I"]))).toContain("IRON");
    expect(refineProducts(fitted([], ["MODULE_ORE_REFINERY_I"]))).not.toContain("FUEL");
    expect(refineProducts(fitted([], ["MODULE_FUEL_REFINERY_I"]))).toEqual(["FUEL"]);
    expect(refineProducts(fitted(["MOUNT_MINING_LASER_I"]))).toEqual([]);
  });
});

describe("actionBlock", () => {
  const miner = fitted(["MOUNT_MINING_LASER_I", "MOUNT_SURVEYOR_I", "MOUNT_GAS_SIPHON_I"]);

  it("extract and survey run in orbit at any asteroid; siphon at a gas giant", () => {
    for (const type of ["ASTEROID", "ENGINEERED_ASTEROID", "ASTEROID_FIELD"] as const) {
      expect(actionBlock(at(miner, type), "extract", false)).toBeUndefined();
      expect(actionBlock(at(miner, type), "survey", false)).toBeUndefined();
    }

    expect(actionBlock(at(miner, "GAS_GIANT"), "siphon", false)).toBeUndefined();
  });

  it("not in orbit: docked, or in transit", () => {
    expect(actionBlock(withStatus(miner, "DOCKED"), "extract", false)).toBe("Not in orbit");
    expect(actionBlock(withStatus(miner, "IN_TRANSIT"), "extract", false)).toBe("In transit");
  });

  it("the wrong waypoint type", () => {
    expect(actionBlock(at(miner, "PLANET"), "extract", false)).toBe("Not at an asteroid");
    expect(actionBlock(at(miner, "PLANET"), "survey", false)).toBe("Not at an asteroid");
    expect(actionBlock(at(miner, "ASTEROID"), "siphon", false)).toBe("Not at a gas giant");
  });

  it("cooling down, then a full hold", () => {
    expect(actionBlock(at(miner, "ASTEROID"), "extract", true)).toBe("Cooling down");
    expect(actionBlock(at(miner, "ASTEROID", 40), "extract", false)).toBe("Hold full");
    expect(actionBlock(at(miner, "GAS_GIANT", 40), "siphon", false)).toBe("Hold full");
    expect(actionBlock(at(miner, "ASTEROID", 40), "survey", false)).toBeUndefined();
  });

  it("refine needs only to be out of transit and cooled down", () => {
    const refiner = fitted([], ["MODULE_ORE_REFINERY_I"]);

    expect(actionBlock(withStatus(refiner, "DOCKED"), "refine", false)).toBeUndefined();
    expect(actionBlock(withStatus(refiner, "DOCKED"), "refine", true)).toBe("Cooling down");
    expect(actionBlock(withStatus(refiner, "IN_TRANSIT"), "refine", false)).toBe("In transit");
  });
});

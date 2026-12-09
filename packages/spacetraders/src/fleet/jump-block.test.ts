import { describe, expect, it } from "vitest";

import type { Ship } from "@projects/spacetraders-api/query";

import { atGate as shipAtGate, recordedShip, withStatus } from "../test/ship-fixtures";
import { atJumpGate, jumpBlock } from "./jump-block";

describe("atJumpGate", () => {
  it("is true where the ship's waypoint is a jump gate", () => {
    expect(atJumpGate(atGate("IN_ORBIT"))).toBe(true);
  });

  it("is false anywhere else", () => {
    expect(atJumpGate(withStatus(recordedShip(), "IN_ORBIT"))).toBe(false);
  });
});

describe("jumpBlock", () => {
  it("lets a ship in orbit at a gate jump", () => {
    expect(jumpBlock(atGate("IN_ORBIT"), false)).toBeUndefined();
  });

  it("asks a docked ship to orbit first", () => {
    expect(jumpBlock(atGate("DOCKED"), false)).toBe("Orbit first");
  });

  it("waits for a ship still flying to the gate", () => {
    expect(jumpBlock(atGate("IN_TRANSIT"), false)).toBe("In transit");
  });

  it("waits out the ship's cooldown", () => {
    expect(jumpBlock(atGate("IN_ORBIT"), true)).toBe("Cooling down");
  });
});

// The recorded ship at the recorded system's jump gate, `status`.
function atGate(status: Ship["nav"]["status"]): Ship {
  return withStatus(shipAtGate(recordedShip()), status);
}

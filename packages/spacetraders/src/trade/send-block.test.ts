import { expect, it } from "vitest";

import { recordedShip, withStatus } from "../test/ship-fixtures";
import { sendBlock } from "./send-block";

// The recorded ship is at X1-DG43-A1.
const inOrbit = withStatus(recordedShip(), "IN_ORBIT");

it("a ship in orbit in the market's system can be sent", () => {
  expect(sendBlock(inOrbit, "X1-DG43-B7")).toBeUndefined();
});

it.each([
  ["In transit", withStatus(recordedShip(), "IN_TRANSIT"), "X1-DG43-B7"],
  ["In another system", inOrbit, "X1-ZZ9-B7"],
  ["Docked: orbit first", withStatus(recordedShip(), "DOCKED"), "X1-DG43-B7"],
  ["Already there", inOrbit, "X1-DG43-A1"],
])("%s", (reason, ship, market) => {
  expect(sendBlock(ship, market)).toBe(reason);
});

it("a ship in transit is in transit, whichever system it's bound for", () => {
  expect(sendBlock(withStatus(recordedShip(), "IN_TRANSIT"), "X1-ZZ9-B7")).toBe("In transit");
});

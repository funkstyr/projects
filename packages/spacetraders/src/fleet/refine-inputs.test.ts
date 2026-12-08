import { expect, it } from "vitest";

import { holding, recordedShip } from "../test/ship-fixtures";
import { heldInput, REFINE_INPUTS } from "./refine-inputs";

it("each product names the good it is refined from", () => {
  expect(REFINE_INPUTS.IRON).toBe("IRON_ORE");
  expect(REFINE_INPUTS.MERITIUM).toBe("MERITIUM_ORE");
  expect(REFINE_INPUTS.FUEL).toBe("HYDROCARBON");
});

it("the hold's units of a product's input, zero when it holds none", () => {
  const ship = holding(recordedShip(), "IRON_ORE", 30);

  expect(heldInput(ship, "IRON")).toEqual({ symbol: "IRON_ORE", units: 30 });
  expect(heldInput(ship, "FUEL")).toEqual({ symbol: "HYDROCARBON", units: 0 });
});

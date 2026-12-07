import { describe, expect, it } from "vitest";

import { getMyShipsOptions, getStatusOptions } from "./gen/@tanstack/react-query.gen";
import { navigateShip } from "./gen/sdk.gen";

describe("generated client", () => {
  it("names the status query by its operation id", () => {
    expect(getStatusOptions().queryKey[0]["_id"]).toBe("getStatus");
  });

  it("exposes the ship SDK function", () => {
    expect(navigateShip).toBeInstanceOf(Function);
  });

  it("exposes the ships query options", () => {
    expect(getMyShipsOptions).toBeInstanceOf(Function);
  });
});

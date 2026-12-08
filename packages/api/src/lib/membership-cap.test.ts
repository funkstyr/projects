import { describe, expect, it } from "vitest";

import { assertWithinCap, CapTaken, refusingCapTaken } from "./membership-cap";

const refuse = async (count: number): Promise<never> => {
  throw new Error(`cap error at ${count}`);
};

const capTaken = async (): Promise<string> => {
  throw new CapTaken(10);
};

const collided = async (): Promise<string> => {
  throw new Error("slug_collision_after_retry");
};

describe("assertWithinCap", () => {
  it("lets the create through when its Membership brings the user to the cap", async () => {
    await expect(assertWithinCap(async () => 10, 10)).resolves.toBeUndefined();
  });

  it("refuses a create that took the user past the cap, reporting the count before it", async () => {
    await expect(assertWithinCap(async () => 11, 10)).rejects.toEqual(new CapTaken(10));
    await expect(assertWithinCap(async () => 11, 10)).rejects.toHaveProperty("count", 10);
  });
});

describe("refusingCapTaken", () => {
  it("returns what the create returns", async () => {
    await expect(refusingCapTaken(async () => "slug", refuse)).resolves.toBe("slug");
  });

  it("turns a CapTaken into the refusal, with the count", async () => {
    await expect(refusingCapTaken(capTaken, refuse)).rejects.toThrow("cap error at 10");
  });

  it("lets any other failure through", async () => {
    await expect(refusingCapTaken(collided, refuse)).rejects.toThrow("slug_collision_after_retry");
  });
});

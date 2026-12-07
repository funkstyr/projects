import { describe, expect, it } from "vitest";

import { initials } from "./initials";

describe("initials", () => {
  it("takes the first letters of the first two words, upper-cased", () => {
    expect(initials("ada lovelace byron")).toBe("AL");
  });

  it("is one letter for a one-word name", () => {
    expect(initials("  Grace ")).toBe("G");
  });

  it("is a question mark for a blank name", () => {
    expect(initials("   ")).toBe("?");
  });
});

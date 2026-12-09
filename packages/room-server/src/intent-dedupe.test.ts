import { describe, expect, it } from "vitest";

import { iid, uid } from "./_ids-test-utils";
import { createSeenIntents, repeatedIntent } from "./intent-dedupe";

describe("repeatedIntent", () => {
  it("lets an intent id through once per user and refuses it after", () => {
    const seen = createSeenIntents();

    expect(repeatedIntent(seen, uid("alice"), iid("i-1"))).toBeNull();
    expect(repeatedIntent(seen, uid("alice"), iid("i-1"))).toBe("duplicate_intent");
  });

  it("keeps each user's intent ids apart: ids are the client's own", () => {
    const seen = createSeenIntents();

    expect(repeatedIntent(seen, uid("alice"), iid("i-1"))).toBeNull();
    expect(repeatedIntent(seen, uid("bob"), iid("i-1"))).toBeNull();
  });

  it("remembers only the newest `cap` intents: the oldest goes first", () => {
    const seen = createSeenIntents(2);

    expect(repeatedIntent(seen, uid("alice"), iid("i-1"))).toBeNull();
    expect(repeatedIntent(seen, uid("alice"), iid("i-2"))).toBeNull();
    expect(repeatedIntent(seen, uid("alice"), iid("i-3"))).toBeNull();

    // i-1 was evicted to make room for i-3; i-2 and i-3 are still held.
    expect(repeatedIntent(seen, uid("alice"), iid("i-2"))).toBe("duplicate_intent");
    expect(repeatedIntent(seen, uid("alice"), iid("i-3"))).toBe("duplicate_intent");
    expect(repeatedIntent(seen, uid("alice"), iid("i-1"))).toBeNull();
  });

  it("refusing a repeat doesn't count as a newer intent", () => {
    const seen = createSeenIntents(2);

    repeatedIntent(seen, uid("alice"), iid("i-1"));
    repeatedIntent(seen, uid("alice"), iid("i-2"));
    repeatedIntent(seen, uid("alice"), iid("i-1"));
    repeatedIntent(seen, uid("alice"), iid("i-3"));

    expect(repeatedIntent(seen, uid("alice"), iid("i-1"))).toBeNull();
  });
});

import { type } from "arktype";
import { describe, expect, expectTypeOf, it } from "vitest";

import { eventPosition, intentId, roomSlug, userId } from "./ids";
import type { EventPosition, IntentId, RoomSlug, UserId } from "./ids";
import { decodeEvent, decodeIntent } from "./kinds";
import type { KnownEvent, KnownIntent } from "./kinds";

const joined = JSON.stringify({
  kind: "room.member_joined",
  payload: { userId: "alice", slot: 0, displayName: "Alice" },
  id: "e-1",
  ts: 1,
  position: 3,
  from: null,
  durable: true,
});

describe("decoded frames", () => {
  it("carry branded ids and positions", () => {
    const intent = decodeIntent(
      JSON.stringify({ kind: "royalty.vacate", payload: { userId: "bob" }, intentId: "i-1" }),
    );

    const event = decodeEvent(joined);

    if (!intent.ok || intent.value.kind !== "royalty.vacate") {
      throw new Error("expected a vacate");
    }

    if (!event.ok || event.value.kind !== "room.member_joined") {
      throw new Error("expected a member_joined");
    }

    expectTypeOf(intent.value.intentId).toEqualTypeOf<IntentId>();
    expectTypeOf(intent.value.payload.userId).toEqualTypeOf<UserId>();
    expectTypeOf(event.value.position).toEqualTypeOf<EventPosition>();
    expectTypeOf(event.value.payload.userId).toEqualTypeOf<UserId>();
    expect(event.value.position).toBe(3);
  });

  it("don't let one id pass for another", () => {
    expectTypeOf<UserId>().not.toExtend<IntentId>();
    expectTypeOf<IntentId>().not.toExtend<RoomSlug>();
    expectTypeOf<string>().not.toExtend<UserId>();
    expectTypeOf<number>().not.toExtend<EventPosition>();
  });

  it("still pass wherever a plain value or a KnownIntent / KnownEvent is taken", () => {
    expectTypeOf<UserId>().toExtend<string>();
    expectTypeOf<EventPosition>().toExtend<number>();
    expectTypeOf<
      Extract<ReturnType<typeof decodeIntent>, { ok: true }>["value"]
    >().toExtend<KnownIntent>();
    expectTypeOf<
      Extract<ReturnType<typeof decodeEvent>, { ok: true }>["value"]
    >().toExtend<KnownEvent>();
  });
});

describe("the id schemas", () => {
  it("check the same values as before, branding only the type", () => {
    expect(userId("alice")).toBe("alice");
    expect(intentId("")).toBeInstanceOf(type.errors);
    expect(eventPosition(-1)).toBeInstanceOf(type.errors);
    expect(eventPosition(1.5)).toBeInstanceOf(type.errors);
    expect(roomSlug("abcd1234")).toBe("abcd1234");
    expect(roomSlug("../x")).toBeInstanceOf(type.errors);
  });
});

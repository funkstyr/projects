import { describe, expectTypeOf, it } from "vitest";

import type { ConnectionId, EventPosition, UserId } from "@projects/room-protocol/ids";

import { cid, pos, uid } from "./_ids-test-utils";
import { createSeenIntents, repeatedIntent } from "./intent-dedupe";
import { loadDisplayName } from "./member-presence";
import { positionAfter, viewEnvelope } from "./room-step";
import type { AuthRevalidator, Connection } from "./types";

// The host's ids are branded (room-protocol's ids.ts), so tsc refuses one in
// another's place: a connection id where a user id belongs, or a raw number
// where a position belongs. The checks are tsc's; vitest runs them as no-ops.
describe("branded ids in room-server's signatures", () => {
  it("refuses a connection id where a user id is required", () => {
    const connection = cid("c-1");

    expectTypeOf(connection).not.toExtend<UserId>();
    expectTypeOf<Connection["userId"]>().toEqualTypeOf<UserId | null>();
    expectTypeOf<Connection["connectionId"]>().toEqualTypeOf<ConnectionId>();
    expectTypeOf(loadDisplayName).parameter(1).toEqualTypeOf<UserId>();
    expectTypeOf(repeatedIntent).parameter(1).toEqualTypeOf<UserId>();
    expectTypeOf<Awaited<ReturnType<AuthRevalidator>>>().toEqualTypeOf<{ userId: UserId } | null>();

    // @ts-expect-error -- a ConnectionId is not a UserId
    repeatedIntent(createSeenIntents(), connection, "i-1");
  });

  it("refuses a user id where a connection id is required", () => {
    expectTypeOf(uid("alice")).not.toExtend<ConnectionId>();
  });

  it("counts positions only from a position", () => {
    expectTypeOf(positionAfter).returns.toEqualTypeOf<EventPosition>();
    expectTypeOf(viewEnvelope).parameter(3).toEqualTypeOf<EventPosition>();
    expectTypeOf(pos(3)).toExtend<number>();
  });
});

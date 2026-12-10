import { describe, expect, it } from "vitest";

import { FIRST_POSITION, serverEvent, stepRoom } from "@projects/room-server/room-step";

import { iid, uid } from "./_ids-test-utils";
import { moduleFor } from "./room-kinds";
import type { WorkerRoomKind } from "./room-kinds";
import type { LoadedRoom } from "./room-loader";
import {
  attachmentOf,
  holdsSeat,
  intentGate,
  redactFor,
  roleOf,
  seatHolders,
} from "./room-sockets";

const HOST = uid("g-host");

const clock = { now: () => 0, nextEventId: () => crypto.randomUUID() };

// A freshly founded Room of `kind`, as `foundRoom` makes it.
function freshRoom(kind: WorkerRoomKind): LoadedRoom {
  const kindModule = moduleFor(kind, { guestChat: false });

  const state = kindModule.reducer.initialState({
    id: "object-1",
    kind,
    name: null,
    createdBy: HOST,
    createdAt: 0,
  });

  return {
    kindModule,
    state,
    nextPosition: FIRST_POSITION,
    kind,
    creatorId: HOST,
    slug: null,
    visibility: "private",
    closed: false,
    finished: false,
  };
}

// A Royalty Room where the host has claimed a Seat.
function seatedRoyalty(): LoadedRoom {
  const room = freshRoom("royalty");
  const claim = { kind: "royalty.claim_seat", payload: {}, intentId: iid("c") } as const;
  const step = stepRoom(room.kindModule.reducer, room.state, claim, HOST, room.nextPosition, clock);

  if (!step.ok) {
    throw new Error(`claim refused: ${step.reason}`);
  }

  return { ...room, state: step.state, nextPosition: step.nextPosition };
}

// A socket's attachment as workerd hands it back: whatever was stored.
function socketWith(
  attached: Record<string, string | null>,
): Pick<WebSocket, "deserializeAttachment"> {
  return { deserializeAttachment: () => attached };
}

describe("attachmentOf", () => {
  it("reads a guest's or a Spectator's attachment", () => {
    expect([
      attachmentOf(socketWith({ viewerId: "g-1" })),
      attachmentOf(socketWith({ viewerId: null })),
    ]).toEqual([{ viewerId: "g-1" }, { viewerId: null }]);
  });

  it("treats an attachment of another shape as a Spectator's", () => {
    expect(attachmentOf(socketWith({ playerId: "g-1" }))).toEqual({ viewerId: null });
  });
});

describe("roleOf", () => {
  it("names a guest or a Spectator", () => {
    expect([roleOf(HOST), roleOf(null)]).toEqual(["guest", "spectator"]);
  });
});

describe("seat holders", () => {
  it("has none before the Room is founded", () => {
    expect(seatHolders(null)).toEqual([]);
  });

  it("knows who holds a Seat in a kind with Seats", () => {
    const room = seatedRoyalty();

    expect(seatHolders(room).map((holder) => holder.userId)).toEqual([HOST]);
    expect([holdsSeat(room, HOST), holdsSeat(room, uid("g-other"))]).toEqual([true, false]);
  });

  it("answers null for holding a Seat in a kind without Seats", () => {
    expect(holdsSeat(freshRoom("tictactoe"), HOST)).toBeNull();
  });
});

describe("intentGate", () => {
  it("reads the Room's standing, its send budgets and the sender's Seat", () => {
    const gate = intentGate({ ...seatedRoyalty(), closed: true }, HOST);

    expect(gate.closed).toBe(true);
    expect(gate.holdsSeat).toBe(true);
    expect(gate.rateLimits.length).toBeGreaterThan(0);
  });
});

describe("redactFor", () => {
  it("leaves an event as it is with no Room", () => {
    const online = serverEvent(
      {
        kind: "room.member_online",
        payload: { userId: HOST, slot: 0, displayName: "North" },
        durable: false,
      },
      FIRST_POSITION,
      clock,
    );

    expect(redactFor(null, online)).toBe(online);
  });

  it("sends nothing of an event the Room's kind redacts to nothing", () => {
    // Built by hand: `serverEvent` refuses a durable event that wouldn't decode.
    const garbled = {
      kind: "royalty.tribute_returned",
      payload: { seat: 9 },
      durable: true,
      id: "garbled",
      ts: 0,
      position: FIRST_POSITION,
      from: null,
    };

    expect(redactFor(freshRoom("royalty"), garbled)).toBeNull();
  });
});

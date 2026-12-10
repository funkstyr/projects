import { describe, expect, it } from "vitest";

import { intentId, userId } from "@projects/room-protocol/ids";

import { iid, slugOf, uid } from "./_ids-test-utils";
import {
  afterStep,
  createIntentMemory,
  freshIntentId,
  guestIntentRejection,
  hostAdmission,
  guestPlayerId,
  isGuestSecret,
  listingStatus,
  lobbyCall,
  nextRoomFacts,
  nextRoomFounding,
  nextRoomRefusal,
  slugFor,
} from "./room-session";
import type { ListingFacts } from "./room-session";

describe("freshIntentId", () => {
  it("mints a new intent id each time, one the wire schema takes", () => {
    const first = freshIntentId();

    expect(intentId(first)).toBe(first);
    expect(freshIntentId()).not.toBe(first);
  });
});

describe("guest identity", () => {
  it("accepts a UUID-shaped secret and rejects junk", () => {
    expect(isGuestSecret(crypto.randomUUID())).toBe(true);
    expect(isGuestSecret("short")).toBe(false);
    expect(isGuestSecret("has spaces in it, nope")).toBe(false);
  });

  it("derives the same public id from the same secret", async () => {
    const secret = crypto.randomUUID();

    expect(await guestPlayerId(secret)).toBe(await guestPlayerId(secret));
  });

  it("never publishes the secret itself", async () => {
    const secret = crypto.randomUUID();
    const id = await guestPlayerId(secret);

    expect(id).not.toContain(secret);
    expect(id).toMatch(/^g-[0-9a-f]{16}$/);
  });

  it("a Room with no stored slug is keyed by its object id", () => {
    expect(slugFor({ slug: null }, "do-id-1")).toBe("do-id-1");
    expect(slugFor({ slug: slugOf("abcd") }, "do-id-1")).toBe("abcd");
  });
});

// A public tic-tac-toe Room whose creator `g-1` is the only guest here.
const waiting: ListingFacts = {
  visibility: "public",
  creatorId: uid("g-1"),
  hasOpenSeat: true,
  connectedGuestIds: [uid("g-1")],
  table: null,
  closed: false,
};

// A public Royalty table with two Players, two bots, nobody queued.
const royaltyTable: ListingFacts = {
  ...waiting,
  hasOpenSeat: true,
  connectedGuestIds: [uid("g-1"), uid("g-2")],
  table: { fill: { humanSeats: 2, queued: 0 }, queueCap: 8 },
};

describe("listingStatus", () => {
  it("lists a tic-tac-toe Room only while its creator waits alone", () => {
    expect(listingStatus(waiting)).toBe("listed");
    expect(listingStatus({ ...waiting, connectedGuestIds: [uid("g-1"), uid("g-2")] })).toBe(
      "delisted",
    );
  });

  it("keeps a Royalty table listed after a second guest sits down", () => {
    expect(listingStatus(royaltyTable)).toBe("listed");
  });

  it("keeps a full Royalty table listed while its queue has room", () => {
    const full = {
      ...royaltyTable,
      hasOpenSeat: false,
      table: { fill: { humanSeats: 4, queued: 7 }, queueCap: 8 },
    };

    expect(listingStatus(full)).toBe("listed");
    expect(
      listingStatus({ ...full, table: { fill: { humanSeats: 4, queued: 8 }, queueCap: 8 } }),
    ).toBe("delisted");
  });

  it("never lists a private Royalty Room, or one nobody is connected to", () => {
    expect(listingStatus({ ...royaltyTable, visibility: "private" })).toBe("delisted");
    expect(listingStatus({ ...royaltyTable, connectedGuestIds: [] })).toBe("delisted");
  });

  it("never lists a Room its host has closed", () => {
    expect(listingStatus({ ...royaltyTable, closed: true })).toBe("delisted");
    expect(listingStatus({ ...waiting, closed: true })).toBe("delisted");
  });
});

describe("lobbyCall", () => {
  const listed = { status: "listed", fill: { humanSeats: 2, queued: 0 } } as const;

  it("tells the Lobby when a Room is listed or delisted", () => {
    expect(lobbyCall({ status: "delisted", fill: null }, listed)).toBe("list");
    expect(lobbyCall(listed, { status: "delisted", fill: null })).toBe("delist");
  });

  it("re-tells the Lobby when a listed table's seat fill changes", () => {
    expect(lobbyCall(listed, { status: "listed", fill: { humanSeats: 3, queued: 0 } })).toBe(
      "list",
    );
  });

  it("stays quiet when nothing the Lobby shows has changed", () => {
    expect(lobbyCall(listed, { status: "listed", fill: { humanSeats: 2, queued: 0 } })).toBeNull();
    expect(
      lobbyCall({ status: "delisted", fill: null }, { status: "delisted", fill: null }),
    ).toBeNull();
  });
});

describe("hostAdmission", () => {
  const claim = { kind: "royalty.claim_seat", payload: {}, intentId: iid("i") } as const;

  it("lets a guest's intent through to a founded Room", () => {
    expect(hostAdmission(claim, uid("g-1"), true)).toEqual({ intent: claim, viewerId: "g-1" });
  });

  it("refuses leaving, system-only intents, Spectators and an unfounded Room", () => {
    const leave = { kind: "room.leave", payload: {}, intentId: iid("l") } as const;

    const vacate = {
      kind: "royalty.vacate",
      payload: { userId: uid("g-2") },
      intentId: iid("v"),
    } as const;

    expect([
      hostAdmission(leave, uid("g-1"), true),
      hostAdmission(vacate, uid("g-1"), true),
      hostAdmission(claim, null, true),
      hostAdmission(claim, uid("g-1"), false),
    ]).toEqual([
      { refused: "unsupported_intent" },
      { refused: "system_only_intent" },
      { refused: "spectator_cannot_act" },
      { refused: "spectator_cannot_act" },
    ]);
  });
});

describe("guestIntentRejection", () => {
  const chatMessage = {
    kind: "chat.send_message",
    payload: { text: "gg" },
    intentId: iid("i"),
  } as const;

  const budget = {
    intentKinds: ["royalty.pass"],
    count: 1,
    windowMs: 10_000,
    reason: "rate_limit_game_action",
  } as const;

  it("refuses every intent in a closed Room", () => {
    const limits = createIntentMemory();

    expect(
      guestIntentRejection(
        { closed: true, rateLimits: [], holdsSeat: true },
        limits,
        { kind: "royalty.claim_seat", payload: {}, intentId: iid("i") },
        userId.assert("g-1"),
        0,
      ),
    ).toBe("room_closed");
  });

  it("lets Play again into a closed Room, within the game-action budget", () => {
    const limits = createIntentMemory();

    const again = {
      kind: "royalty.play_again",
      payload: { nextSlug: slugOf("Kq7mZp2rTx") },
      intentId: iid("i"),
    } as const;

    const room = {
      closed: true,
      rateLimits: [{ ...budget, intentKinds: ["royalty.play_again"] as const }],
      holdsSeat: false,
    };

    expect(guestIntentRejection(room, limits, again, userId.assert("g-1"), 0)).toBeNull();
    expect(
      guestIntentRejection(room, limits, { ...again, intentId: iid("j") }, userId.assert("g-1"), 1),
    ).toBe("rate_limit_game_action");
  });

  it("refuses an intent past the kind's send budget", () => {
    const room = { closed: false, rateLimits: [budget], holdsSeat: true };
    const limits = createIntentMemory();

    const pass = { kind: "royalty.pass", payload: {}, intentId: iid("i") } as const;

    expect(guestIntentRejection(room, limits, pass, userId.assert("g-1"), 0)).toBeNull();
    expect(
      guestIntentRejection(room, limits, { ...pass, intentId: iid("j") }, userId.assert("g-1"), 1),
    ).toBe("rate_limit_game_action");
  });

  it("refuses an envelope it has taken as duplicate_intent, before it spends the budget", () => {
    const room = { closed: false, rateLimits: [{ ...budget, count: 2 }], holdsSeat: true };
    const memory = createIntentMemory();
    const pass = { kind: "royalty.pass", payload: {}, intentId: iid("i") } as const;

    expect(guestIntentRejection(room, memory, pass, userId.assert("g-1"), 0)).toBeNull();
    expect(guestIntentRejection(room, memory, pass, userId.assert("g-1"), 1)).toBe(
      "duplicate_intent",
    );
    // The repeat spent nothing: a budget of two still has room for a new one.
    expect(
      guestIntentRejection(room, memory, { ...pass, intentId: iid("j") }, userId.assert("g-1"), 2),
    ).toBeNull();
  });

  it("refuses chat from a guest without a Seat before it spends their budget", () => {
    const chatBudget = {
      ...budget,
      intentKinds: ["chat.send_message"],
      reason: "rate_limit_send_message",
    } as const;

    const limits = createIntentMemory();
    const unseated = { closed: false, rateLimits: [chatBudget], holdsSeat: false };
    const seated = { ...unseated, holdsSeat: true };

    expect(guestIntentRejection(unseated, limits, chatMessage, userId.assert("g-1"), 0)).toBe(
      "seat_required",
    );
    expect(guestIntentRejection(seated, limits, chatMessage, userId.assert("g-1"), 1)).toBeNull();
  });

  it("refuses chat in a closed Room as room_closed, Seat or not", () => {
    const room = { closed: true, rateLimits: [], holdsSeat: true };

    expect(
      guestIntentRejection(room, createIntentMemory(), chatMessage, userId.assert("g-1"), 0),
    ).toBe("room_closed");
  });
});

describe("afterStep", () => {
  const event = { id: "e", ts: 0, position: 0, from: null, durable: true, payload: {} };

  const open = { closed: false, finished: false };

  it("closes the Room on room.closed but keeps its sockets for Play again", () => {
    expect(afterStep(open, [{ ...event, kind: "room.closed" }])).toEqual({
      closed: true,
      finished: false,
      closeSockets: false,
    });
  });

  it("finishes the Room and closes every socket once room.next is out", () => {
    expect(afterStep({ ...open, closed: true }, [{ ...event, kind: "room.next" }])).toEqual({
      closed: true,
      finished: true,
      closeSockets: true,
    });
  });

  it("changes nothing for any other step", () => {
    expect(afterStep(open, [{ ...event, kind: "royalty.started" }])).toEqual({
      closed: false,
      finished: false,
      closeSockets: false,
    });
  });
});

describe("Play again's next Room", () => {
  const here = { kind: "royalty", creatorId: uid("g-host"), visibility: "public" } as const;

  it("is founded for the host, with this Room's kind and Visibility", () => {
    expect(nextRoomFounding(here, slugOf("Kq7mZp2rTx"))).toEqual({
      creatorId: uid("g-host"),
      kind: "royalty",
      slug: slugOf("Kq7mZp2rTx"),
      visibility: "public",
    });
  });

  it("reads a founded Room's facts, and none for an unfounded one", () => {
    expect(nextRoomFacts({ kind: "royalty", creatorId: uid("g-host"), closed: false })).toEqual({
      kind: "royalty",
      createdBy: "g-host",
      closed: false,
    });
    expect(nextRoomFacts(null)).toBeNull();
  });
});

function playAgain(nextSlug: string) {
  return {
    kind: "royalty.play_again",
    payload: { nextSlug: slugOf(nextSlug) },
    intentId: iid("i"),
  } as const;
}

describe("nextRoomRefusal", () => {
  const here = {
    slug: slugOf("royHere1"),
    kind: "royalty",
    creatorId: uid("g-host"),
    visibility: "private",
    closed: true,
    finished: false,
  } as const;

  const theirs = { kind: "royalty", createdBy: uid("g-host"), closed: false };

  it("founds the host's next Room through the object and lets Play again through", async () => {
    const asked: Array<string> = [];

    const refusal = await nextRoomRefusal(here, playAgain("royNext1"), uid("g-host"), async (f) => {
      asked.push(f.slug);

      return theirs;
    });

    expect(refusal).toBeNull();
    expect(asked).toEqual(["royNext1"]);
  });

  it("refuses a next Room another guest founded", async () => {
    const refusal = await nextRoomRefusal(here, playAgain("royNext1"), uid("g-host"), async () => ({
      ...theirs,
      createdBy: uid("g-other"),
    }));

    expect(refusal).toBe("invalid_next_room");
  });

  it("refuses this Room itself without calling it", async () => {
    let called = false;

    const refusal = await nextRoomRefusal(here, playAgain(here.slug), uid("g-host"), async () => {
      called = true;

      return theirs;
    });

    expect(refusal).toBe("invalid_next_room");
    expect(called).toBe(false);
  });

  it("says the next Room is unavailable when the object can't be reached", async () => {
    const refusal = await nextRoomRefusal(here, playAgain("royNext1"), uid("g-host"), async () => {
      throw new Error("overloaded");
    });

    expect(refusal).toBe("next_room_unavailable");
  });

  it("founds nothing for a Play again the Room would refuse: open, or already moved on", async () => {
    let called = false;

    const found = async () => {
      called = true;

      return theirs;
    };

    const open = { ...here, closed: false };
    const finished = { ...here, finished: true };

    expect(await nextRoomRefusal(open, playAgain("royNext1"), uid("g-host"), found)).toBeNull();
    expect(await nextRoomRefusal(finished, playAgain("royNext1"), uid("g-host"), found)).toBeNull();
    expect(called).toBe(false);
  });

  it("founds nothing for anyone but the host, or for any other intent", async () => {
    let called = false;

    const found = async () => {
      called = true;

      return theirs;
    };

    expect(await nextRoomRefusal(here, playAgain("royNext1"), uid("g-other"), found)).toBeNull();
    expect(
      await nextRoomRefusal(
        here,
        { kind: "royalty.pass", payload: {}, intentId: iid("i") },
        uid("g-host"),
        found,
      ),
    ).toBeNull();
    expect(called).toBe(false);
  });
});

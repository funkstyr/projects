import { describe, expect, it } from "vitest";

import { ROOM_KINDS } from "@projects/room-protocol/room-kind";

import { hostOptionsOf, moduleFor, roomKindOf } from "./room-kinds";

const CHAT_OFF = { guestChat: false };
const CHAT_ON = { guestChat: true };

describe("roomKindOf", () => {
  it("knows the kinds this Worker hosts and nothing else", () => {
    expect(roomKindOf("tictactoe")).toBe("tictactoe");
    expect(roomKindOf("royalty")).toBe("royalty");
    expect(roomKindOf("chat")).toBeNull();
    expect(roomKindOf(null)).toBeNull();
  });
});

describe("moduleFor", () => {
  it("hosts every protocol game kind under its own name", () => {
    const games = ROOM_KINDS.filter((kind) => kind !== "chat");

    const hosted = games.map((kind) => {
      const workerKind = roomKindOf(kind);

      return workerKind === null ? null : moduleFor(workerKind, CHAT_OFF).kind;
    });

    expect(hosted).toEqual(games);
  });

  it("hands back each hosted kind's module from its game package", () => {
    expect(moduleFor("royalty", CHAT_OFF).kind).toBe("royalty");
    expect(moduleFor("tictactoe", CHAT_ON).kind).toBe("tictactoe");
  });

  it("lets a Royalty Room take chat while guest chat is on, with its send budget and typing debounce", () => {
    const policy = moduleFor("royalty", CHAT_ON).intentPolicy;

    expect(policy?.rateLimits?.map((l) => l.reason)).toContain("rate_limit_send_message");
    expect(policy?.debounced?.eventKind).toBe("chat.typing");
  });

  it("keeps chat out of a Royalty Room while guest chat is off", () => {
    const policy = moduleFor("royalty", CHAT_OFF).intentPolicy;

    expect(policy?.rateLimits?.map((l) => l.reason)).not.toContain("rate_limit_send_message");
    expect(policy?.debounced).toBeUndefined();
  });

  it("keeps chat out of tic-tac-toe", () => {
    expect(moduleFor("tictactoe", CHAT_ON).intentPolicy?.debounced).toBeUndefined();
  });
});

describe("hostOptionsOf", () => {
  it('turns guest chat on only for the var\'s "on"; production\'s "off" and anything else is off', () => {
    expect(hostOptionsOf({ GUEST_ROOM_CHAT: "on" })).toEqual(CHAT_ON);
    expect(hostOptionsOf({ GUEST_ROOM_CHAT: "off" })).toEqual(CHAT_OFF);
    expect(hostOptionsOf({ GUEST_ROOM_CHAT: "" })).toEqual(CHAT_OFF);
  });
});

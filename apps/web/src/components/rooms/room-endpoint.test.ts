import { describe, expect, it, vi } from "vitest";

import { env } from "@projects/env/web";
import type { RoomKind } from "@projects/game-shell/room-backend";
import { roomSlug } from "@projects/room-protocol/ids";
import type { RoomSlug } from "@projects/room-protocol/ids";

import { roomBackend, roomBackendFor, serverRoomSocketOptions } from "./room-endpoint";
import { usesGuestRooms } from "./uses-guest-rooms";

describe("serverRoomSocketOptions", () => {
  it("always targets the Bun server's Room path, with no guest query", () => {
    const options = serverRoomSocketOptions(roomSlug.assert("chat1"));

    expect(options).toEqual({
      host: new URL(env.VITE_SERVER_URL).host,
      room: "chat1",
      basePath: "ws/room/chat1",
      protocol: env.VITE_SERVER_URL.startsWith("https:") ? "wss" : "ws",
    });
  });
});

describe("roomBackend", () => {
  it("plays guest Rooms with a Lobby on the rooms-worker, else Bun-server Rooms without one", () => {
    expect(usesGuestRooms).toBe(env.VITE_ROOM_HOST !== undefined);

    expect(roomBackend.lobby).toEqual(
      env.VITE_ROOM_HOST === undefined ? undefined : { roomHost: env.VITE_ROOM_HOST },
    );
  });

  it("founds a guest Room as its own kind, or joins a Bun-server Room with the session", () => {
    const royalty = roomBackend.socketOptionsFor("royalty")(roomSlug.assert("abcd"));

    expect(royalty.basePath).toBe("ws/room/abcd");
    expect(royalty.query?.["kind"]).toBe(env.VITE_ROOM_HOST === undefined ? undefined : "royalty");
  });
});

describe("roomBackendFor", () => {
  it("opens a Bun-server Room with its create call", async () => {
    const createRoom = vi.fn<(input: { kind: RoomKind }) => Promise<{ slug: RoomSlug }>>(
      async () => ({ slug: roomSlug.assert("newRoom1") }),
    );

    await expect(roomBackendFor(undefined, createRoom).openRoom("royalty")).resolves.toBe(
      "newRoom1",
    );
    expect(createRoom).toHaveBeenCalledWith({ kind: "royalty" });
  });

  it("opens a guest Room by picking a fresh slug, with no create call", async () => {
    const createRoom = vi.fn<(input: { kind: RoomKind }) => Promise<{ slug: RoomSlug }>>();

    const backend = roomBackendFor("https://rooms.example", createRoom);

    await expect(backend.openRoom("royalty")).resolves.toMatch(/^[A-Za-z0-9]{10}$/);
    expect(createRoom).not.toHaveBeenCalled();
    expect(backend.lobby).toEqual({ roomHost: "https://rooms.example" });
  });
});

import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { OpenGame } from "@projects/room-client/use-open-games";

import { slugOf } from "../_ids-test-utils";
import { OpenRoomPage } from "../open-room-page";
import { guestRoomBackend } from "../room-backend";
import { renderInRouter } from "../testing/render-in-router";

const guests = guestRoomBackend("https://rooms.example", { chat: false });

// The Lobby lists these Rooms.
function lobbyLists(rooms: ReadonlyArray<OpenGame>): void {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof globalThis.fetch>(async () => Response.json({ rooms })),
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Open games", () => {
  it("joins a waiting tic-tac-toe Room from its row", async () => {
    lobbyLists([{ slug: slugOf("tttWait"), kind: "tictactoe", waitingSince: Date.now() }]);

    await renderInRouter(() => <OpenRoomPage kind="tictactoe" backend={guests} />);

    const join = await screen.findByRole("link", { name: "Join" });

    expect(join.getAttribute("href")).toBe("/tic-tac-toe/m/tttWait");
  });

  it("offers to watch a full Royalty table, and hides it on request", async () => {
    lobbyLists([
      {
        slug: slugOf("royFull"),
        kind: "royalty",
        waitingSince: Date.now(),
        humanSeats: 4,
        queued: 1,
      },
      {
        slug: slugOf("royOpen"),
        kind: "royalty",
        waitingSince: Date.now(),
        humanSeats: 2,
        queued: 0,
      },
    ]);

    await renderInRouter(() => <OpenRoomPage kind="royalty" backend={guests} />);

    expect((await screen.findByRole("link", { name: "Watch" })).getAttribute("href")).toBe(
      "/royalty/m/royFull",
    );

    fireEvent.click(screen.getByRole("switch", { name: "Hide full tables" }));

    expect(screen.queryByRole("link", { name: "Watch" })).toBeNull();
    expect(screen.getByRole("link", { name: "Join" }).getAttribute("href")).toBe(
      "/royalty/m/royOpen",
    );
  });
});

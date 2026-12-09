import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FakeWebSocket,
  forgetSockets,
  latestSocket,
  openedSockets,
} from "@projects/config/fake-websocket";
import { createAgent } from "@projects/core-ui/ui-agent";

import { slugOf } from "./_ids-test-utils";
import { guestRoomBackend, serverRoomBackend } from "./room-backend";
import type { RoomSearch } from "./room-search";
import { RoyaltyRoomPage } from "./royalty-room-page";
import { renderInRouter } from "./testing/render-in-router";
import { TicTacToeRoomPage } from "./tic-tac-toe-room-page";

const guests = guestRoomBackend("https://rooms.example", { chat: false });

// The guest backend with guest chat on: seated guests chat.
const chattyGuests = guestRoomBackend("https://rooms.example", { chat: true });

// The guest backend with guest chat off, as in production: no chat at all.
const quietGuests = guests;

const NO_SEARCH: RoomSearch = {};

const PUBLIC: RoomSearch = { visibility: "public" };

beforeEach(() => {
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

afterEach(() => {
  cleanup();
  forgetSockets();
  vi.unstubAllGlobals();
});

// The URL of the Room socket the page opened (PartySocket connects on a
// later tick).
async function socketUrl(): Promise<URL> {
  await vi.waitFor(() => expect(openedSockets()).toBeGreaterThan(0));

  return new URL(latestSocket().url);
}

describe("TicTacToeRoomPage", () => {
  it("joins the Room by its slug, as a private Room unless asked", async () => {
    await renderInRouter(() => (
      <TicTacToeRoomPage slug="ttt1" search={NO_SEARCH} backend={guests} />
    ));

    const url = await socketUrl();

    expect(url.pathname).toBe("/ws/room/ttt1");
    expect(url.searchParams.get("kind")).toBe("tictactoe");
    expect(url.searchParams.get("visibility")).toBe("private");
  });

  it("founds the Room public when its link asks", async () => {
    await renderInRouter(() => <TicTacToeRoomPage slug="ttt1" search={PUBLIC} backend={guests} />);

    expect((await socketUrl()).searchParams.get("visibility")).toBe("public");
  });

  it("says online play isn't available without a Room backend", async () => {
    await renderInRouter(() => (
      <TicTacToeRoomPage slug="ttt1" search={NO_SEARCH} backend={undefined} />
    ));

    screen.getByRole("link", { name: "Play the bot instead" });
  });

  it("says there's no Room at a link whose slug can't be one, and opens no socket", async () => {
    await renderInRouter(() => (
      <TicTacToeRoomPage slug="not a slug" search={NO_SEARCH} backend={guests} />
    ));

    screen.getByRole("heading", { name: "There's no Room at this link" });
    expect(openedSockets()).toBe(0);
  });
});

// One server → client frame, as the Room sends it.
function frame(event: { kind: string; payload: object }): string {
  return JSON.stringify({ ...event, id: "e", ts: 0, position: 0, from: null, durable: false });
}

const memberSnapshot = frame({
  kind: "room.snapshot",
  payload: {
    members: [{ userId: "alice", slot: 0, displayName: "Alice", online: true, lastSeenAt: null }],
    recentEvents: [],
    spectatorCount: 0,
    yourRole: "member",
    yourSlot: 0,
    yourUserId: "alice",
  },
});

function spectatorSnapshot(yourUserId: string | null): string {
  return frame({
    kind: "room.snapshot",
    payload: {
      members: [],
      recentEvents: [],
      spectatorCount: 1,
      yourRole: "spectator",
      yourSlot: null,
      yourUserId,
    },
  });
}

const anonymousSnapshot = spectatorSnapshot(null);

const fullRoomSnapshot = spectatorSnapshot("zed");

const bot = { kind: "bot", strategy: "hard" } as const;

function tableFrame(occupants: ReadonlyArray<object>, mySeat: number | null): string {
  return frame({
    kind: "royalty.state_snapshot",
    payload: {
      phase: "waiting",
      gameNumber: 0,
      turn: null,
      seats: occupants.map((occupant, seat) => ({
        seat,
        occupant,
        cardCount: 0,
        finished: false,
        passed: false,
      })),
      top: null,
      lastPlayer: null,
      log: [],
      titles: null,
      mySeat,
      myHand: null,
    },
  });
}

const waitingTable = tableFrame([bot, bot, bot, bot], null);

// A guest Room's Table, with this guest (`g-me`) in North or watching.
function guestTable(mySeat: 0 | null): string {
  const me = { kind: "human", userId: "g-me" };

  return tableFrame([mySeat === 0 ? me : bot, bot, bot, bot], mySeat);
}

function typing(userId: string): string {
  return frame({ kind: "chat.typing", payload: { userId } });
}

async function openTable(): Promise<void> {
  await socketUrl();

  act(() => latestSocket().accept());
  act(() => latestSocket().deliver(memberSnapshot));
  act(() => latestSocket().deliver(waitingTable));
}

describe("RoyaltyRoomPage", () => {
  it("founds a public Royalty Room when its link asks", async () => {
    await renderInRouter(() => <RoyaltyRoomPage slug="roy1" search={PUBLIC} backend={guests} />);

    const url = await socketUrl();

    expect(url.searchParams.get("kind")).toBe("royalty");
    expect(url.searchParams.get("visibility")).toBe("public");
  });

  it("connects to the Bun server with the session on a signed-in backend", async () => {
    const server = serverRoomBackend("http://localhost:3000", async () => slugOf("x"));

    await renderInRouter(() => <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={server} />);

    const url = await socketUrl();

    expect(url.href).toMatch(/^ws:\/\/localhost:3000\/ws\/room\/roy1/);
    expect(url.searchParams.get("guest")).toBeNull();
  });

  it("chats beside the Table on the Bun server, over the Room's socket", async () => {
    const server = serverRoomBackend("http://localhost:3000", async () => slugOf("x"));

    await renderInRouter(() => <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={server} />);
    await openTable();

    screen.getByRole("region", { name: "Room chat" });

    await createAgent().act({
      steps: [
        { ref: "Message", action: "setValue", args: ["good luck"] },
        { ref: "Send", action: "press" },
      ],
    });

    const said = latestSocket().sent.filter((raw) => raw.includes('"kind":"chat.send_message"'));

    expect(said).toHaveLength(1);
    expect(said[0]).toContain('"text":"good luck"');
  });

  // The phone's Log/Chat sheet unmounts its Chat tab when it closes; the page holds one draft
  // for it and the side chat, so a half-typed line is in both and survives either.
  it("keeps one chat draft for the side chat and the phone sheet", async () => {
    const server = serverRoomBackend("http://localhost:3000", async () => slugOf("x"));

    await renderInRouter(() => <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={server} />);
    await openTable();

    const side = screen.getByRole("region", { name: "Room chat" });

    fireEvent.input(within(side).getByLabelText("Message"), {
      target: { value: "half a thought" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Log/ }));

    const sheet = screen.getByRole("dialog", { name: "Log and chat" });

    fireEvent.click(within(sheet).getByRole("tab", { name: /Chat/ }));

    expect(within(sheet).getByLabelText("Message")).toHaveProperty("value", "half a thought");
  });

  it("asks an anonymous Spectator to sign in to chat", async () => {
    const server = serverRoomBackend("http://localhost:3000", async () => slugOf("x"));

    await renderInRouter(() => <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={server} />);
    await socketUrl();

    act(() => latestSocket().accept());
    act(() => latestSocket().deliver(anonymousSnapshot));
    act(() => latestSocket().deliver(waitingTable));

    screen.getByText("Sign in to chat.");
    expect(screen.queryByLabelText("Message")).toBeNull();
  });

  it("tells a signed-in Spectator of a full Room they can read along", async () => {
    const server = serverRoomBackend("http://localhost:3000", async () => slugOf("x"));

    await renderInRouter(() => <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={server} />);
    await socketUrl();

    act(() => latestSocket().accept());
    act(() => latestSocket().deliver(fullRoomSnapshot));
    act(() => latestSocket().deliver(waitingTable));

    screen.getByText("The Room is full: you can read along.");
  });

  it("lets a seated guest chat beside the Table, never typing to themselves", async () => {
    await renderInRouter(() => (
      <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={chattyGuests} />
    ));
    await socketUrl();

    act(() => latestSocket().accept());
    act(() => latestSocket().deliver(guestTable(0)));
    act(() => latestSocket().deliver(typing("g-me")));

    const input = screen.getByLabelText<HTMLTextAreaElement>("Message");

    expect(input.disabled).toBe(false);
    expect(screen.queryByText(/is typing/)).toBeNull();
  });

  it("disables chat for a guest without a Seat, saying why", async () => {
    await renderInRouter(() => (
      <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={chattyGuests} />
    ));
    await socketUrl();

    act(() => latestSocket().accept());
    act(() => latestSocket().deliver(guestTable(null)));

    expect(screen.getByLabelText<HTMLTextAreaElement>("Message").disabled).toBe(true);
    screen.getByText(/Take a Seat to chat/);
  });

  it("shows a guest no chat on a backend without it", async () => {
    await renderInRouter(() => (
      <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={quietGuests} />
    ));
    await socketUrl();

    act(() => latestSocket().accept());
    act(() => latestSocket().deliver(guestTable(0)));

    expect(screen.queryByRole("region", { name: "Room chat" })).toBeNull();
  });

  it("says online play isn't available without a Room backend", async () => {
    await renderInRouter(() => (
      <RoyaltyRoomPage slug="roy1" search={NO_SEARCH} backend={undefined} />
    ));

    screen.getByRole("link", { name: "Play the bots instead" });
  });

  it("says there's no Room at a link whose slug can't be one, and opens no socket", async () => {
    await renderInRouter(() => <RoyaltyRoomPage slug="x" search={NO_SEARCH} backend={guests} />);

    screen.getByRole("heading", { name: "There's no Room at this link" });
    expect(openedSockets()).toBe(0);
  });
});

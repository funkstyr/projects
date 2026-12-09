import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FakeWebSocket,
  forgetSockets,
  latestSocket,
  openedSockets,
} from "@projects/config/fake-websocket";
import { eventPosition, roomSlug, userId } from "@projects/room-protocol/ids";
import type { KnownEvent } from "@projects/room-protocol/kinds";
import { orpc } from "@/utils/orpc";

import { ChatRoom } from "./chat-room";

type SnapshotPayload = Extract<KnownEvent, { kind: "room.snapshot" }>["payload"];

const alice = {
  userId: userId.assert("u_alice"),
  slot: 0,
  displayName: "Alice",
  online: true,
  lastSeenAt: null,
};

const bob = {
  userId: userId.assert("u_bob"),
  slot: 1,
  displayName: "Bob",
  online: false,
  lastSeenAt: 1,
};

const hello: KnownEvent = {
  kind: "chat.message_sent",
  payload: { text: "hello room" },
  id: "m1",
  ts: 1_796_300_000_000,
  position: eventPosition.assert(1),
  from: "u_bob",
  durable: true,
};

function snapshot(overrides: Partial<SnapshotPayload>): string {
  const payload: SnapshotPayload = {
    members: [alice, bob],
    recentEvents: [hello],
    spectatorCount: 0,
    yourRole: "member",
    yourSlot: 0,
    yourUserId: userId.assert("u_alice"),
    ...overrides,
  };

  return JSON.stringify({
    kind: "room.snapshot",
    payload,
    id: "s1",
    ts: 1_796_300_000_000,
    position: eventPosition.assert(2),
    from: null,
    durable: false,
  });
}

const queryClient = new QueryClient();

// The Chat Room page in an in-memory router, its socket on a FakeWebSocket.
async function openRoom(frame: string): Promise<void> {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <ChatRoom slug={roomSlug.assert("chat1")} /> }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  // The socket opens after the router's first render, which can take well
  // over waitFor's 1 s default on a loaded CI runner.
  await vi.waitFor(() => expect(openedSockets()).toBe(1), { timeout: 4000 });

  act(() => latestSocket().accept());
  act(() => latestSocket().deliver(frame));
}

beforeEach(() => {
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

afterEach(() => {
  cleanup();
  forgetSockets();
  vi.unstubAllGlobals();
});

describe("ChatRoom", () => {
  it("shows a Member the messages, the Members and the input", async () => {
    await openRoom(snapshot({ spectatorCount: 2 }));

    await screen.findByText("hello room");
    screen.getByRole("heading", { name: "Members (2)" });
    screen.getByText("(you)");
    screen.getByText("(offline)");
    screen.getByText("+ 2 watching");
    screen.getByLabelText("Message");
  });

  it("opens the Members in a sheet from the Room's header", async () => {
    await openRoom(snapshot({ spectatorCount: 2 }));

    fireEvent.click(await screen.findByRole("button", { name: "Members (2)" }));

    const sheet = await screen.findByRole("dialog", { name: "Members (2)" });

    within(sheet).getByText("(you)");
    within(sheet).getByText("+ 2 watching");
  });

  it("names the Room as the Room list does, and says nothing of a live connection", async () => {
    await openRoom(snapshot({}));

    await screen.findByText("hello room");
    screen.getByRole("heading", { name: "Room chat1" });
    expect(screen.queryByText("open")).toBeNull();
    expect(screen.queryByText("Live")).toBeNull();
  });

  it("names a named Room by its name, from the Room list", async () => {
    queryClient.setQueryData(orpc.room.list.queryOptions().queryKey, [
      {
        slug: "chat1",
        kind: "chat",
        name: "Friday night",
        memberCount: 2,
        lastEventAt: null,
        mySlotIndex: 0,
      },
    ]);

    await openRoom(snapshot({}));

    await screen.findByRole("heading", { name: "Friday night" });

    queryClient.removeQueries({ queryKey: orpc.room.list.queryOptions().queryKey });
  });

  it("shows the connection when the socket drops", async () => {
    await openRoom(snapshot({}));

    await screen.findByText("hello room");
    act(() => latestSocket().drop());

    await screen.findByText("Reconnecting…");
  });

  it("asks an anonymous Spectator to sign in to send", async () => {
    await openRoom(snapshot({ yourRole: "spectator", yourSlot: null, yourUserId: null }));

    await screen.findByText("hello room");
    screen.getByRole("link", { name: "Sign in to send" });
    expect(screen.queryByLabelText("Message")).toBeNull();
  });

  it("tells a signed-in Spectator the Room is full", async () => {
    await openRoom(
      snapshot({ yourRole: "spectator", yourSlot: null, yourUserId: userId.assert("u_carol") }),
    );

    await screen.findByText(/This Room is full/);
    screen.getByText("Waiting for a slot to open up...");
  });

  it("prompts a Member of too many Rooms to leave one", async () => {
    await openRoom(
      snapshot({
        yourRole: "spectator",
        yourSlot: null,
        yourUserId: userId.assert("u_carol"),
        reason: "membership_cap",
      }),
    );

    await screen.findByText(/already a Member of 10 Rooms/);
  });
});

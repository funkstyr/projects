import type { GameRoomKinds, RoomKindModule } from "@projects/room-protocol/room-kind";
import { hostedModule } from "@projects/room-server/room-kinds";
import { royaltyRoomKind } from "@projects/royalty/room";
import { tictactoeRoomKind } from "@projects/tic-tac-toe/room";

// How this Worker is configured to host Rooms (its env, `guestChatOf`).
export type HostOptions = {
  // Chat in Royalty Rooms, which only a guest holding a Seat may send (`guest-chat.ts`). Off in
  // production: each message is a Durable Object write, against the Free plan's daily budget.
  guestChat: boolean;
};

// The Room kinds this Worker hosts, from their game packages (the same modules the Bun server
// registers): once with Royalty's chat and once without, as the Worker's `GUEST_ROOM_CHAT` var
// says. Without chat, chat intents are refused. Typed at `unknown` state: the RoomObject only
// ever hands a kind back the state its own reducer produced. Keyed by the protocol's game kinds,
// so a new one fails tsc here until the Worker hosts it.
const withChat = {
  tictactoe: hostedModule(tictactoeRoomKind),
  royalty: hostedModule(royaltyRoomKind, { chat: true }),
} satisfies GameRoomKinds;

const withoutChat = {
  tictactoe: withChat.tictactoe,
  royalty: hostedModule(royaltyRoomKind, { chat: false }),
} satisfies GameRoomKinds;

export type WorkerRoomKind = keyof typeof withChat;

function isWorkerRoomKind(value: string): value is WorkerRoomKind {
  return Object.hasOwn(withChat, value);
}

export function roomKindOf(value: string | null): WorkerRoomKind | null {
  return value !== null && isWorkerRoomKind(value) ? value : null;
}

export function moduleFor(kind: WorkerRoomKind, host: HostOptions): RoomKindModule {
  return (host.guestChat ? withChat : withoutChat)[kind];
}

// The Worker's `GUEST_ROOM_CHAT` var as host options: on only when it says "on".
export function hostOptionsOf(env: { GUEST_ROOM_CHAT: string }): HostOptions {
  return { guestChat: env.GUEST_ROOM_CHAT === "on" };
}

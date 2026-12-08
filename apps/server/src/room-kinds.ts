import type { GameRoomKinds } from "@projects/room-protocol/room-kind";
import { royaltyRoomKind } from "@projects/royalty/room";
import { tictactoeRoomKind } from "@projects/tic-tac-toe/room";

// The game kinds this server hosts besides chat (room-server's own). Keyed by
// the protocol's kinds, so a new one fails tsc here until it's registered.
export const gameRoomKinds = {
  royalty: royaltyRoomKind,
  tictactoe: tictactoeRoomKind,
} satisfies GameRoomKinds;

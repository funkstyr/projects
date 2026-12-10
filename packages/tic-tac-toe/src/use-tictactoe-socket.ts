import { useCallback } from "react";

import type { RoomSocketOptions } from "@projects/room-client/room-endpoint";
import { useRoomSocket } from "@projects/room-client/use-room-socket";
import type { RoomConnection } from "@projects/room-client/use-room-socket";
import type { RoomSlug } from "@projects/room-protocol/ids";
import { isKindRejection } from "@projects/room-protocol/rejections";
import type { KindRejection, RejectionReason } from "@projects/room-protocol/rejections";
import type { StateSnapshotPayload } from "@projects/room-protocol/tictactoe";

export type UseTicTacToeSocket = {
  connection: RoomConnection;
  snapshot: StateSnapshotPayload | null;
  move: (cell: number) => void;
  rematch: () => void;
};

// Keyed by every tic-tac-toe rejection, so a new one fails tsc here until
// it's worded.
const TICTACTOE_COPY = {
  not_your_turn: "It isn't your turn yet.",
  not_a_player: "Both sides are taken — you're watching this one.",
  game_over: "This game is over.",
  game_in_progress: "Finish this game before a rematch.",
  illegal_move: "That square is taken.",
} as const satisfies Record<KindRejection<"tictactoe">, string>;

// The host's reasons a player can hit; the rest fall back.
const HOST_COPY = new Map<RejectionReason, string>([
  ["spectator_cannot_act", "Sign in to play."],
  ["unsupported_intent", "That isn't supported here."],
]);

function rejectionCopy(reason: RejectionReason): string {
  if (isKindRejection("tictactoe", reason)) {
    return TICTACTOE_COPY[reason];
  }

  return HOST_COPY.get(reason) ?? `Move rejected (${reason}).`;
}

// Plays a tic-tac-toe Room over the shared Room WebSocket. The server sends
// this viewer's board (`tictactoe.state_snapshot`) on connect and after every
// change, so the latest one is the whole view. Moves are fire-and-forget: the
// next snapshot is the acknowledgement, and a rejection comes back as a toast.
// `socketOptionsFor` picks the host (the app's env decides); pass a stable,
// module-level function so the socket only reopens when the slug changes.
export function useTicTacToeSocket(
  slug: RoomSlug,
  socketOptionsFor: (slug: RoomSlug) => RoomSocketOptions,
): UseTicTacToeSocket {
  const { connection, snapshot, send } = useRoomSocket({
    slug,
    socketOptionsFor,
    snapshotKind: "tictactoe.state_snapshot",
    rejectionCopy,
  });

  const move = useCallback(
    (cell: number) => send({ kind: "tictactoe.move", payload: { cell } }),
    [send],
  );

  const rematch = useCallback(() => send({ kind: "tictactoe.rematch", payload: {} }), [send]);

  return { connection, snapshot, move, rematch };
}

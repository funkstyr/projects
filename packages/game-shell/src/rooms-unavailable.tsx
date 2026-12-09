import { Link } from "@tanstack/react-router";

import type { RoomKind } from "./room-backend";

const BOT_SEARCH = { difficulty: "easy" } as const;

type RoomsUnavailableProps = {
  kind: RoomKind;
  // `no_room`: the link's slug can't name a Room. Otherwise the app has no
  // Room backend (a static build without `VITE_ROOM_HOST`).
  reason?: "no_backend" | "no_room";
};

const HEADING = {
  no_backend: "Online play isn't available here",
  no_room: "There's no Room at this link",
} as const;

// Shown on Room pages that can't open their Room.
export function RoomsUnavailable({
  kind,
  reason = "no_backend",
}: RoomsUnavailableProps): React.ReactElement {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">{HEADING[reason]}</h1>

      {kind === "royalty" ? (
        <Link to="/royalty" className="text-muted-foreground text-sm underline">
          Play the bots instead
        </Link>
      ) : (
        <Link
          to="/tic-tac-toe"
          search={BOT_SEARCH}
          className="text-muted-foreground text-sm underline"
        >
          Play the bot instead
        </Link>
      )}
    </div>
  );
}

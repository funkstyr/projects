import { roomSlug, userId } from "@projects/room-protocol/ids";
import type { EventPosition, RoomSlug, UserId } from "@projects/room-protocol/ids";
import { decodeEvent } from "@projects/room-protocol/kinds";
import type { RoomFacts, RoomKindModule } from "@projects/room-protocol/room-kind";
import { FIRST_POSITION, replayLog } from "@projects/room-server/room-step";
import type { LoggedEvent } from "@projects/room-server/room-step";

import { logEvent } from "./log";
import { moduleFor, roomKindOf } from "./room-kinds";
import type { HostOptions, WorkerRoomKind } from "./room-kinds";
import { visibilityOf } from "./room-session";
import type { Visibility } from "./room-session";
import type { Founding, RoomStore } from "./room-store";

// A Room in memory: its kind's module, the reducer state and the founding
// facts. `slug` is null for Rooms founded before it was stored.
export type LoadedRoom = {
  kindModule: RoomKindModule;
  state: unknown;
  nextPosition: EventPosition;
  kind: WorkerRoomKind;
  creatorId: UserId;
  slug: RoomSlug | null;
  visibility: Visibility;
  // Closed for good (`room.closed` is in its log): every intent but the
  // host's Play again is refused.
  closed: boolean;
  // Its host has sent everyone on (`room.next` is in its log).
  finished: boolean;
};

// Records a new Room's founding facts and starts it from the initial state.
export function foundRoom(
  store: RoomStore,
  objectId: string,
  founding: Founding & { kind: WorkerRoomKind },
  host: HostOptions,
): LoadedRoom {
  store.found(founding);

  const kindModule = moduleFor(founding.kind, host);
  const row = roomRow(objectId, founding.creatorId, founding.kind);
  const state = kindModule.reducer.initialState(row);

  return {
    ...founding,
    kindModule,
    state,
    nextPosition: FIRST_POSITION,
    closed: false,
    finished: false,
  };
}

// Rebuilds the Room from its stored events; null when it was never founded.
export function loadRoom(store: RoomStore, objectId: string, host: HostOptions): LoadedRoom | null {
  const meta = store.meta();

  const creator = meta.get("creator");
  const kind = roomKindOf(meta.get("kind") ?? null);

  if (creator === undefined || kind === null) {
    return null;
  }

  const creatorId = userId.assert(creator);

  const log = store.events().map((row): LoggedEvent => {
    const parsed = decodeEvent(row.body);

    if (!parsed.ok) {
      // A lost event: replay goes on without it, but says which, at error level.
      logEvent(
        "replay_skipped_event",
        {
          slug: meta.get("slug") ?? null,
          kind: row.kind,
          position: row.position,
          error: parsed.error,
        },
        "error",
      );
    }

    return { position: row.position, event: parsed.ok ? parsed.value : null };
  });

  const kindModule = moduleFor(kind, host);
  const initial = kindModule.reducer.initialState(roomRow(objectId, creatorId, kind));
  const { state, nextPosition, closed, finished } = replayLog(kindModule.reducer, initial, log);
  const stored = meta.get("slug");
  const slug = stored === undefined ? null : roomSlug.assert(stored);
  const visibility = visibilityOf(meta.get("visibility"));

  return { kindModule, state, nextPosition, kind, creatorId, slug, visibility, closed, finished };
}

function roomRow(objectId: string, creatorId: UserId, kind: WorkerRoomKind): RoomFacts {
  return {
    id: objectId,
    kind,
    name: null,
    createdBy: creatorId,
    createdAt: 0,
  };
}

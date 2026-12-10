import { and, eq, inArray } from "drizzle-orm";

import { roomEvent } from "@projects/db/schema/room";
import type { EventEnvelope } from "@projects/room-protocol/envelope";
import type { EventPosition, UserId } from "@projects/room-protocol/ids";
import { durable, parseKnownEvent } from "@projects/room-protocol/kinds";
import type { KnownEvent } from "@projects/room-protocol/kinds";
import type { RoomRow } from "@projects/room-protocol/room-kind";

import { storedPosition } from "./checked-ids";
import { loadMembers } from "./member-presence";
import type { MemberInfo } from "./member-presence";
import { prunedPositions } from "./room-step";
import type { LoggedEvent } from "./room-step";
import type { RoomServerDb } from "./types";

type RoomEventRow = typeof roomEvent.$inferSelect;

// A stored event replay couldn't use, and why.
type SkippedEvent = { position: EventPosition; kind: string; error: string };

export type RehydratedRoom = {
  log: Array<LoggedEvent>;
  members: ReadonlyMap<UserId, MemberInfo>;
};

// Loads the Room's whole event log, oldest first, plus the current member
// set. The caller (RoomActor) replays the log with `replayLog`. A row that no
// longer decodes stays in the log as a null event (its slot still counts) and
// is reported: an error log, and `countSkipped` with its kind.
export async function rehydrateRoom(
  db: RoomServerDb,
  room: RoomRow,
  countSkipped: (kind: string) => void,
): Promise<RehydratedRoom> {
  const rows = await db
    .select()
    .from(roomEvent)
    .where(eq(roomEvent.roomId, room.id))
    .orderBy(roomEvent.position);

  const log: Array<LoggedEvent> = [];
  const skipped: Array<SkippedEvent> = [];

  for (const row of rows) {
    const position = storedPosition(row.position);
    const read = rowToDurableEvent(row);

    if (!read.ok) {
      skipped.push({ position, kind: row.kind, error: read.error });
    }

    log.push({ position, event: read.ok ? read.value : null });
  }

  reportSkippedEvents(room.slug, skipped, countSkipped);

  const members = await loadMembers(db, room.id);

  return { log, members };
}

// Each skipped row is a lost event: say which, loudly (an error log and `count`), rather than
// replay without it in silence.
function reportSkippedEvents(
  slug: string,
  skipped: ReadonlyArray<SkippedEvent>,
  count: (kind: string) => void,
): void {
  for (const { position, kind, error } of skipped) {
    console.error("replay_skipped_event", { slug, kind, position, error });
    count(kind);
  }
}

// Append a durable event and prune the Room's log in one transaction: each
// kind's events are capped on their own (`prunedPositions`), the host's
// `room.*` ones with the Room's own kind `primary`.
export async function persistAndPruneEvent(
  db: RoomServerDb,
  roomId: string,
  primary: string,
  ev: EventEnvelope,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(roomEvent).values({
      roomId,
      position: ev.position,
      id: ev.id,
      kind: ev.kind,
      fromUserId: ev.from,
      payload: JSON.stringify(ev.payload),
      ts: ev.ts,
    });

    const log = await tx
      .select({ position: roomEvent.position, kind: roomEvent.kind })
      .from(roomEvent)
      .where(eq(roomEvent.roomId, roomId));

    const pruned = prunedPositions(
      log.map((row) => ({ position: storedPosition(row.position), kind: row.kind })),
      primary,
    );

    if (pruned.length > 0) {
      await tx
        .delete(roomEvent)
        .where(and(eq(roomEvent.roomId, roomId), inArray(roomEvent.position, pruned)));
    }
  });
}

function rowToDurableEvent(
  row: RoomEventRow,
): { ok: true; value: KnownEvent } | { ok: false; error: string } {
  // Source of truth for "is this kind durable" lives in
  // `@projects/room-protocol/kinds`. A row whose kind isn't in the registry
  // (legacy data), whose payload no longer matches its kind's schema, or
  // whose kind is registered as transient (shouldn't be in the log: hosts
  // check in `stepRoom` / `serverEvent` before writing) is dropped from rehydration.
  // Stored payloads are untrusted until `parseKnownEvent` validates them below.
  const payload: unknown = JSON.parse(row.payload);

  const parsed = parseKnownEvent({
    kind: row.kind,
    payload,
    id: row.id,
    ts: row.ts,
    position: row.position,
    from: row.fromUserId,
    durable: true,
  });

  if (!parsed.ok) {
    return parsed;
  }

  if (!durable[parsed.value.kind]) {
    return { ok: false, error: `${parsed.value.kind} isn't a durable kind` };
  }

  return parsed;
}

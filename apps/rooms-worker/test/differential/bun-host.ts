import { createClient } from "@libsql/client";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  account,
  accountRelations,
  session,
  sessionRelations,
  user,
  userRelations,
  verification,
} from "@projects/db/schema/auth";
import {
  room as roomTable,
  roomEvent,
  roomEventRelations,
  roomMember,
  roomMemberRelations,
  roomRelations,
} from "@projects/db/schema/room";
import { applyMigrations } from "@projects/db/test-migrate";
import type { EventEnvelope } from "@projects/room-protocol/envelope";
import { roomSlug, userId } from "@projects/room-protocol/ids";
import type { ConnectionId } from "@projects/room-protocol/ids";
import { decodeIntent } from "@projects/room-protocol/kinds";
import { VACATE_GRACE_MS } from "@projects/room-protocol/limits";
import type { RoomRow } from "@projects/room-protocol/room-kind";
import { RoomActor } from "@projects/room-server/room-actor";
import type { RoomActorDeps } from "@projects/room-server/room-actor";
import { hostedModule } from "@projects/room-server/room-kinds";
import type { Connection } from "@projects/room-server/types";
import { royaltyRoomKind } from "@projects/royalty/room";

import { intentIdFor, nextRoomSlug, payloadFor } from "./scenario";
import type { HeardMessage, HeardSocket, HostRun, Scenario, Step, Viewer } from "./scenario";

type Timer = { run: () => Promise<void>; delayMs: number; live: boolean };

const USERS: ReadonlyArray<Viewer> = ["host", "bob", "carol"];

// A socket's id on the Bun host. ws-upgrade mints real ones; this harness
// attaches its own straight to the actor.
function connectionIdOf(value: string): ConnectionId {
  // SAFETY: unique per socket in this run (who plus a running count), which is
  // all a ConnectionId promises; it never crosses the wire.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the harness's only ConnectionId constructor (see SAFETY)
  return value as ConnectionId;
}

const ROYALTY = hostedModule(royaltyRoomKind, { chat: true });

// The Bun server's tables, as its drizzle client is given them.
const SCHEMA = {
  account,
  accountRelations,
  session,
  sessionRelations,
  user,
  userRelations,
  verification,
  room: roomTable,
  roomEvent,
  roomEventRelations,
  roomMember,
  roomMemberRelations,
  roomRelations,
};

// The Bun server's side: a RoomActor on a fresh libsql file, its timers run
// by hand (`graceRunsOut`) and its clock still, as room-server's tests run it.
// Each User's id is their viewer name.
export async function playOnBun(scenario: Scenario, slug: string): Promise<HostRun> {
  const client = createClient({
    url: `file:${join(mkdtempSync(join(tmpdir(), "diff-")), "room.db")}`,
  });

  await applyMigrations(client);

  const db = drizzle({ client, schema: SCHEMA });

  for (const id of USERS) {
    // eslint-disable-next-line no-await-in-loop -- a handful of rows
    await db.run(sql`
      INSERT INTO user (id, name, email, email_verified, created_at, updated_at)
      VALUES (${id}, ${id}, ${`${id}@test`}, 0, 0, 0)
    `);
  }

  const room: RoomRow = {
    id: "room-diff",
    slug: roomSlug.assert(slug),
    kind: "royalty",
    name: null,
    createdBy: userId.assert("host"),
    createdAt: 0,
  };

  await db.run(sql`
    INSERT INTO room (id, slug, kind, created_by, created_at)
    VALUES (${room.id}, ${slug}, 'royalty', 'host', 0), ('room-next', ${nextRoomSlug(slug)}, 'royalty', 'host', 0)
  `);

  let timers: Array<Timer> = [];
  let ids = 0;

  const schedule: NonNullable<RoomActorDeps["schedule"]> = (run, delayMs) => {
    const timer = { run, delayMs, live: true };
    timers.push(timer);

    return () => {
      timer.live = false;
    };
  };

  const newActor = (): RoomActor =>
    new RoomActor(room, ROYALTY, {
      db,
      now: () => 1000,
      nextEventId: () => `e-${++ids}`,
      schedule,
      random: () => 0.25,
    });

  let actor = newActor();
  const sockets: Array<HeardSocket> = [];
  const open = new Map<Viewer, Connection>();

  const connect = async (who: Viewer): Promise<void> => {
    const messages: Array<HeardMessage> = [];
    sockets.push({ who, heard: messages });

    const conn: Connection = {
      connectionId: connectionIdOf(`${who}-${sockets.length}`),
      userId: who === "watcher" ? null : userId.assert(who),
      send: (event: EventEnvelope) => {
        messages.push(event);
      },
      close: () => {
        open.delete(who);
      },
    };

    open.set(who, conn);
    await actor.attach(conn);
  };

  const restart = async (): Promise<void> => {
    for (const conn of open.values()) {
      // eslint-disable-next-line no-await-in-loop -- sockets close one by one
      await actor.detach(conn);
    }

    open.clear();
    timers = [];
    actor = newActor();
  };

  const seed = async (kind: string, count: number): Promise<void> => {
    const rows = await db.all<{ last: number | null }>(
      sql`SELECT max(position) AS last FROM room_event WHERE room_id = ${room.id}`,
    );

    const next = (rows[0]?.last ?? -1) + 1;

    await db.run(sql`
      WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < ${count - 1})
      INSERT INTO room_event (room_id, position, id, kind, from_user_id, payload, ts)
      SELECT ${room.id}, ${next} + i, 'seed-' || i, ${kind}, 'host',
        json_object('text', 'seed ' || i), 0
      FROM n
    `);
  };

  let sent = 0;

  const play = async (step: Step): Promise<void> => {
    switch (step.do) {
      case "connect":
        return connect(step.who);
      case "send": {
        const conn = open.get(step.who);

        if (conn === undefined) {
          throw new Error(`${step.who} sends with no socket open`);
        }

        sent += 1;

        // Decoded from the wire as the server's socket route does.
        const decoded = decodeIntent(
          JSON.stringify({
            kind: step.kind,
            payload: payloadFor(step.payload, slug),
            intentId: step.intentId ?? intentIdFor(step.who, sent),
          }),
        );

        if (!decoded.ok) {
          throw new Error(`${step.kind}: ${decoded.reason} (${decoded.detail})`);
        }

        const intent = decoded.value;

        // The socket route hands a leave to `actor.leave`.
        return intent.kind === "room.leave"
          ? actor.leave(conn, intent.intentId)
          : actor.submit(conn, intent);
      }

      case "disconnect": {
        const conn = open.get(step.who);
        open.delete(step.who);

        return conn === undefined ? undefined : actor.detach(conn);
      }

      case "restart":
        return restart();
      case "graceRunsOut": {
        const due = timers.filter((t) => t.live && t.delayMs === VACATE_GRACE_MS);

        for (const timer of due) {
          timer.live = false;
          // eslint-disable-next-line no-await-in-loop -- in the order they were set
          await timer.run();
        }

        return undefined;
      }

      case "seedLog":
        await seed(step.kind, step.count);

        return restart();
    }
  };

  for (const step of scenario.steps) {
    // eslint-disable-next-line no-await-in-loop -- a script, in order
    await play(step);
  }

  const stored = await db.all<{ kind: string }>(
    sql`SELECT kind FROM room_event WHERE room_id = ${room.id} ORDER BY position`,
  );

  await restart();
  client.close();

  return {
    sockets,
    ids: new Map(USERS.map((id) => [id, id])),
    storedKinds: stored.map((row) => row.kind),
  };
}

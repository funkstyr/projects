import { eq } from "drizzle-orm";

import { roomMember } from "@projects/db/schema/room";
import type { RoomKindModule, RoomRow } from "@projects/room-protocol/room-kind";

import { uid } from "../_ids-test-utils";
import type { TestDb } from "../_test-utils";
import type { MemberInfo } from "../member-presence";
import type { RoomActor } from "../room-actor";
import { rehydrateRoom } from "../room-actor-persistence";
import { replayLog } from "../room-step";
import { firstDifference } from "./_first-difference";
import type { Problem } from "./_problems";
import { SIM_USERS } from "./_sim-steps";
import type { Watcher } from "./_watcher";

export type InvariantContext = {
  actor: RoomActor;
  watcher: Watcher;
  module: RoomKindModule;
  room: RoomRow;
  // The database without gates, for reading what is stored.
  db: TestDb;
};

// Every invariant the run must hold once a round has settled. Empty when all
// hold.
export async function brokenInvariants(ctx: InvariantContext): Promise<Array<Problem>> {
  const { actor, watcher } = ctx;
  const { members, online } = actor.inspectForTests();
  const heard = watcher.problems.splice(0);

  return [
    ...heard,
    ...presenceProblems(watcher, members, online),
    ...(await storedLastSeenProblems(ctx, online)),
    ...seatProblems(ctx.module, actor, members),
    ...watcher.positionProblems(actor.nextPositionForTests),
    ...(await rebuildProblems(ctx)),
  ];
}

function presenceProblems(
  watcher: Watcher,
  members: ReadonlyMap<string, MemberInfo>,
  online: ReadonlySet<string>,
): Array<Problem> {
  const problems: Array<Problem> = [];

  for (const [userId, info] of members) {
    const heard = watcher.presence.get(userId) ?? false;
    const isOnline = online.has(userId);

    if (heard !== isOnline) {
      problems.push({
        rule: "presence",
        detail: `${userId}'s last presence event says ${onOff(heard)}, but they are ${onOff(isOnline)}`,
      });
    }

    if ((info.lastSeenAt === null) !== isOnline) {
      problems.push({
        rule: "last-seen",
        detail: `${userId} has lastSeenAt ${info.lastSeenAt} in memory while ${onOff(isOnline)}`,
      });
    }
  }

  for (const userId of online) {
    if (!members.has(userId)) {
      problems.push({ rule: "presence", detail: `${userId} is online but not a Member` });
    }
  }

  return problems;
}

async function storedLastSeenProblems(
  ctx: InvariantContext,
  online: ReadonlySet<string>,
): Promise<Array<Problem>> {
  const rows = await ctx.db.select().from(roomMember).where(eq(roomMember.roomId, ctx.room.id));

  return rows.flatMap((row) => {
    const isOnline = online.has(row.userId);

    if ((row.lastSeenAt === null) === isOnline) {
      return [];
    }

    const stored = row.lastSeenAt?.getTime() ?? null;

    return [
      {
        rule: "last-seen" as const,
        detail: `${row.userId}'s stored last-seen is ${stored} while ${onOff(isOnline)}`,
      },
    ];
  });
}

// Seats are held by distinct Members, at most four; Member slots are
// distinct and under the kind's cap.
function seatProblems(
  module: RoomKindModule,
  actor: RoomActor,
  members: ReadonlyMap<string, MemberInfo>,
): Array<Problem> {
  const problems: Array<Problem> = [];
  const holders = module.seatHolders?.(actor.inspectForTests().state) ?? [];
  const holderIds = holders.map((holder) => holder.userId);

  if (new Set(holderIds).size !== holderIds.length || holderIds.length > 4) {
    problems.push({ rule: "seats", detail: `Seats held by ${holderIds.join(", ")}` });
  }

  for (const userId of holderIds) {
    if (!members.has(userId)) {
      problems.push({ rule: "seats", detail: `${userId} holds a Seat but is not a Member` });
    }
  }

  const slots = [...members.values()].map((info) => info.slot);
  const cap = module.memberCap ?? Number.POSITIVE_INFINITY;

  if (new Set(slots).size !== slots.length || slots.some((slot) => slot >= cap)) {
    problems.push({ rule: "seats", detail: `Member slots ${slots.join(", ")} (cap ${cap})` });
  }

  return problems;
}

// Everything the actor stored must replay: a skipped row is a lost event.
function lostEvent(kind: string): never {
  throw new Error(`sim: a stored ${kind} event no longer decodes`);
}

// A cold start from the database rebuilds the Room the actor holds: each
// viewer's view, the next position and the Members.
async function rebuildProblems(ctx: InvariantContext): Promise<Array<Problem>> {
  const { actor, module, room } = ctx;
  const { state, members } = actor.inspectForTests();
  const { log, members: stored } = await rehydrateRoom(ctx.db, room, lostEvent);
  const replayed = replayLog(module.reducer, module.reducer.initialState(room), log);
  const differences: Array<string | null> = [];

  // Compared as every viewer sees it (each user, and a Spectator): the kind's
  // state may keep fields no one reads that a replay fills differently
  // (chat's own copy of its messages, positioned only in the log).
  for (const viewer of [...SIM_USERS, null]) {
    differences.push(
      firstDifference(
        module.reducer.view?.(state, viewer === null ? null : uid(viewer)),
        module.reducer.view?.(replayed.state, viewer === null ? null : uid(viewer)),
        `${viewer ?? "a Spectator"}'s view`,
      ),
    );
  }

  if (replayed.nextPosition !== actor.nextPositionForTests) {
    differences.push(
      `next position: live ${actor.nextPositionForTests}, rebuilt ${replayed.nextPosition}`,
    );
  }

  differences.push(
    firstDifference(Object.fromEntries(members), Object.fromEntries(stored), "members"),
  );

  return differences.flatMap((detail) => (detail === null ? [] : [{ rule: "rebuild", detail }]));
}

function onOff(online: boolean): string {
  return online ? "online" : "offline";
}

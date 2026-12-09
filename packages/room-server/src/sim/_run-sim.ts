import { createClient } from "@libsql/client";

import type { RoomRow } from "@projects/room-protocol/room-kind";
import { royaltyRoomKind } from "@projects/royalty/room";

import { cid, slugOf, uid } from "../_ids-test-utils";
import { createTestDb, seedRoom, seedUser, tempDbUrl, testDbOn } from "../_test-utils";
import { RoomActor } from "../room-actor";
import { hostedModule } from "../room-kinds";
import type { Connection } from "../types";
import { gateClient } from "./_gated-client";
import { knownRaceOf } from "./_known-races";
import type { KnownRace } from "./_known-races";
import { seededRng } from "./_prng";
import type { Problem } from "./_problems";
import { brokenInvariants } from "./_sim-invariants";
import { SimScheduler } from "./_sim-scheduler";
import { afterRound, describeRound, emptyModel, nextRound, SIM_USERS } from "./_sim-steps";
import type { SimRound, SimStep, StepOptions } from "./_sim-steps";
import { vacateChecked } from "./_vacate-check";
import { Watcher } from "./_watcher";

export type SimOptions = StepOptions & {
  seed: number;
  rounds: number;
  // Races already pinned by a seed of their own: a problem matching one
  // doesn't end the run, which goes on looking for new ones.
  known: ReadonlyArray<KnownRace>;
};

export type SimFailure = {
  options: SimOptions;
  round: number;
  problems: Array<Problem>;
  // Each round's steps, then the database calls in the order they completed.
  trace: Array<string>;
};

const ROOM: RoomRow = {
  id: "room-sim",
  slug: slugOf("slugsim"),
  kind: "royalty",
  name: null,
  createdBy: uid("alice"),
  createdAt: 0,
};

// One seeded run: a Royalty Room (with chat) on a temp database, played
// round by round, each round's steps together under the scheduler. Returns
// the first round after which an invariant is broken, or null.
export async function runSim(options: SimOptions): Promise<SimFailure | null> {
  const rng = seededRng(options.seed);
  const scheduler = new SimScheduler(rng);
  const url = tempDbUrl();
  const plainClient = createClient({ url });
  const db = await createTestDb(plainClient);

  for (const userId of SIM_USERS) {
    // eslint-disable-next-line no-await-in-loop -- a handful of seed rows
    await seedUser(db, userId);
  }

  await seedRoom(db, ROOM.id, ROOM.slug, ROOM.createdBy, "royalty");

  const raw = createClient({ url });
  const client = gateClient(createClient({ url }), raw, scheduler);
  // Problems seen as steps run, before the round settles.
  const stepProblems: Array<Problem> = [];

  const module = vacateChecked(
    hostedModule(royaltyRoomKind),
    () => actor.inspectForTests().online,
    stepProblems,
  );

  let eventCount = 0;

  const nextEventId = (): string => {
    eventCount += 1;

    return `e${eventCount}`;
  };

  const connections = new Map<string, Connection>();
  const model = emptyModel();
  const trace: Array<string> = [];

  const newActor = (): RoomActor =>
    new RoomActor(ROOM, module, {
      db: testDbOn(client),
      now: scheduler.now,
      nextEventId,
      schedule: scheduler.schedule,
      random: rng.next,
    });

  let actor = newActor();
  let watcher = new Watcher("watcher-0");

  const together = async (tasks: ReadonlyArray<() => Promise<void>>): Promise<Array<Problem>> => {
    const released: Array<string> = [];
    const errors = await scheduler.runTogether(tasks, released);

    trace.push(`    db: ${released.join(", ") || "none"}`);

    return errors.flatMap((error) =>
      error === undefined
        ? []
        : [{ rule: "threw" as const, detail: `${error.name}: ${error.message}` }],
    );
  };

  const runStep = (step: SimStep): Promise<void> => {
    if (step.step === "advance") {
      return scheduler.advance(step.ms);
    }

    if (step.step === "attach") {
      const conn = silentConnection(step.connectionId, step.userId);
      connections.set(step.connectionId, conn);

      return actor.attach(conn);
    }

    const conn = connections.get(step.connectionId);

    if (conn === undefined) {
      throw new Error(`no socket ${step.connectionId}`);
    }

    if (step.step === "detach") {
      return actor.detach(conn);
    }

    return step.step === "leave"
      ? actor.leave(conn, step.intentId)
      : actor.submit(conn, step.intent);
  };

  // Every socket closes, as a server going down closes them, then a fresh
  // actor rebuilds the Room from the database for a new watcher.
  const restart = async (): Promise<Array<Problem>> => {
    const closing = [...connections.values()].map((conn) => () => actor.detach(conn));
    const errors = await together(closing);

    scheduler.cancelTimers();
    connections.clear();
    actor = newActor();
    watcher = new Watcher(`watcher-${trace.length}`);

    return [...errors, ...(await together([() => actor.attach(watcher.connection)]))];
  };

  const play = (round: SimRound): Promise<Array<Problem>> =>
    round.round === "restart"
      ? restart()
      : together(round.steps.map((step) => () => runStep(step)));

  try {
    trace.push("0: watcher attaches");
    const opening = await together([() => actor.attach(watcher.connection)]);

    if (opening.length > 0) {
      return { options, round: 0, problems: opening, trace };
    }

    for (let index = 1; index <= options.rounds; index += 1) {
      const round = nextRound(rng, model, options);

      trace.push(`${index}: ${describeRound(round)}`);

      // eslint-disable-next-line no-await-in-loop -- rounds run one after another
      const errors = await play(round);

      afterRound(model, round);

      // eslint-disable-next-line no-await-in-loop -- checked once the round has settled
      const broken = await brokenInvariants({ actor, watcher, module, room: ROOM, db });
      const problems = [...errors, ...stepProblems.splice(0), ...broken];

      if (problems.some((problem) => knownRaceOf(problem, options.known) === undefined)) {
        return { options, round: index, problems, trace };
      }
    }

    return null;
  } finally {
    client.close();
    raw.close();
    plainClient.close();
  }
}

// The failure as a test prints it: what broke, how to replay it, and the
// rounds that led there.
export function describeFailure(failure: SimFailure): string {
  const { seed, sameUserTogether } = failure.options;
  const replay = `SIM_SEED=${seed}${sameUserTogether ? "" : " SIM_DISTINCT_USERS=1"}`;

  return [
    `seed=${seed} broke after round ${failure.round} (replay: ${replay} bun --filter @projects/room-server test room-actor.sim):`,
    ...failure.problems.map((problem) => `  - ${problem.rule}: ${problem.detail}`),
    "rounds:",
    ...failure.trace,
  ].join("\n");
}

// A player's socket: what it hears isn't checked (the watcher hears it all).
function silentConnection(connectionId: string, userId: string): Connection {
  return { connectionId: cid(connectionId), userId: uid(userId), send: () => {}, close: () => {} };
}

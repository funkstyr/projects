import { describe, expect, it } from "vitest";

import { KNOWN_RACES, knownRaceOf } from "./sim/_known-races";
import type { KnownRace } from "./sim/_known-races";
import { describeFailure, runSim } from "./sim/_run-sim";
import type { SimOptions } from "./sim/_run-sim";

// Seeded runs of a Royalty Room under the simulation scheduler (`sim/`):
// sockets attach, detach, leave and send in concurrent rounds while time
// jumps past the vacate grace and the TTL and the Room restarts from its
// database, with every invariant checked after each round. A failure prints
// its seed; SIM_SEED replays one (SIM_DISTINCT_USERS=1 for a run whose
// rounds touch each user once, as the pinned races' do), and
// SIM_RUNS sets how many seeds the default run tries.
const RUNS = Number(process.env["SIM_RUNS"] ?? 25);
const ROUNDS = 30;
const REPLAY_SEED = process.env["SIM_SEED"] === undefined ? null : Number(process.env["SIM_SEED"]);
const SAME_USER = process.env["SIM_DISTINCT_USERS"] !== "1";

// A run that tolerates the known races, so it fails only on a new one.
function knownTolerated(seed: number, sameUserTogether: boolean): SimOptions {
  return { seed, rounds: ROUNDS, sameUserTogether, known: KNOWN_RACES };
}

// The race's own seed, tolerating every other known race.
function pinned(race: KnownRace): SimOptions {
  const others = KNOWN_RACES.filter((other) => other !== race);

  return {
    seed: race.seed,
    rounds: ROUNDS,
    sameUserTogether: race.sameUserTogether,
    known: others,
  };
}

async function failureText(options: SimOptions): Promise<string | null> {
  const failure = await runSim(options);

  return failure === null ? null : describeFailure(failure);
}

describe("Room actor simulation", () => {
  it.runIf(REPLAY_SEED !== null)("replays SIM_SEED", async () => {
    expect(await failureText(knownTolerated(REPLAY_SEED ?? 0, SAME_USER))).toBeNull();
  });

  // oxlint-disable-next-line local/no-test-timeout-override -- plays RUNS seeded simulations, each on its own temp database: the budget grows with RUNS
  it.skipIf(REPLAY_SEED !== null)(
    `finds no new race in ${RUNS} seeds`,
    async () => {
      for (let seed = 1; seed <= RUNS; seed += 1) {
        // eslint-disable-next-line no-await-in-loop -- one temp database at a time
        expect(await failureText(knownTolerated(seed, true))).toBeNull();
      }
    },
    30_000 + RUNS * 2000,
  );

  // The race #446 pinned: a Member attaching while their last socket closes
  // was announced and stored offline. Presence changes now run one at a time
  // per user.
  it("keeps presence and last-seen straight when a Member attaches mid-detach (seed 173)", async () => {
    expect(await failureText(knownTolerated(173, true))).toBeNull();
  });

  // Expected failures: each known race's seed still breaks it. When a fix
  // lands, its test passes, fails here, and its entry leaves KNOWN_RACES.
  describe.each(KNOWN_RACES)("known race: $name", (race) => {
    it.fails("holds under its seed", async () => {
      expect(await failureText(pinned(race))).toBeNull();
    });

    it("breaks under its seed with its own signs, the same way every time", async () => {
      const failure = await runSim(pinned(race));
      const signs = failure?.problems.filter((problem) => knownRaceOf(problem, [race]) === race);

      expect(signs?.length).toBeGreaterThan(0);
      expect(failure === null ? null : describeFailure(failure)).toMatch(
        new RegExp(`^seed=${race.seed} broke after round \\d+ \\(replay: SIM_SEED=${race.seed}`),
      );
      expect(await runSim(pinned(race))).toEqual(failure);
    });
  });
});

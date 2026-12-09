import type { Problem, Rule } from "./_problems";

// A race the simulation has found and a seed pins, not yet fixed. A run
// passed these goes on past a problem that matches one, looking for new ones;
// each also has a test of its own that expects its seed to break it.
export type KnownRace = {
  name: string;
  // The problems this race shows up as: a rule, and which of its details.
  signs: ReadonlyArray<{ rule: Rule; detail: RegExp }>;
  // A run that breaks it: the seed, and whether it needs same-user rounds.
  seed: number;
  sameUserTogether: boolean;
};

export const KNOWN_RACES: ReadonlyArray<KnownRace> = [
  {
    // Detach writes last-seen and emits offline after an await; an attach of
    // the same user in between goes online first, then the detach lands.
    name: "attach during detach leaves an online Member announced and stored offline (#447)",
    signs: [
      { rule: "presence", detail: /last presence event says offline, but they are online/ },
      { rule: "last-seen", detail: /while online/ },
      { rule: "rebuild", detail: /^members: live .*"lastSeenAt":null.*, rebuilt / },
    ],
    seed: 173,
    sameUserTogether: true,
  },
  {
    // Member joins and leaves take their position, then broadcast after the
    // write, outside the dispatch lock: two at once can go out in reverse.
    name: "concurrent joins and leaves broadcast out of position order",
    signs: [{ rule: "position-order", detail: /arrived after position/ }],
    seed: 2,
    sameUserTogether: false,
  },
  {
    // A restart forgets each offline Player's vacate grace, so they keep
    // their Seat; the TTL sweep later removes the Member and leaves the Seat.
    name: "a restart drops vacate graces, so a swept Member keeps their Seat",
    signs: [{ rule: "seats", detail: /holds a Seat but is not a Member/ }],
    seed: 3,
    sameUserTogether: false,
  },
  {
    // A leave frees the slot in memory before deleting the row; an admission
    // in between takes that slot and its insert breaks the unique slot.
    name: "an admission during a leave reuses the slot before its row is gone",
    signs: [{ rule: "threw", detail: /insert into "room_member"/ }],
    seed: 56,
    sameUserTogether: false,
  },
  {
    // The grace checks the Player is offline, then waits for the dispatch
    // lock behind another step; they reconnect meanwhile and still lose it.
    name: "a vacate grace checks online before the dispatch lock, so a reconnect loses the Seat",
    signs: [{ rule: "vacate-online", detail: /vacated while they were online/ }],
    seed: 312,
    sameUserTogether: false,
  },
];

// The known race a problem is a sign of, if any.
export function knownRaceOf(
  problem: Problem,
  known: ReadonlyArray<KnownRace>,
): KnownRace | undefined {
  return known.find((race) =>
    race.signs.some((sign) => sign.rule === problem.rule && sign.detail.test(problem.detail)),
  );
}

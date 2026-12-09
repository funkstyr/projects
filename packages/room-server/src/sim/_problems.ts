// The rule a broken invariant breaks, so a run can tolerate the races already
// pinned by a seed and still fail on anything new.
export type Rule =
  // A Member's last presence event disagrees with whether they are online.
  | "presence"
  // A stored or in-memory last-seen is null while offline, or set while online.
  | "last-seen"
  // Seats held twice, by a non-Member, or more than four; Member slots clash.
  | "seats"
  // A durable event broadcast after one with a later position.
  | "position-order"
  // The durable positions heard have a gap or repeat, or miss the actor's next.
  | "positions"
  // A Seat freed from a Player who is online.
  | "vacate-online"
  // The log and the database rebuild a different Room than the live one.
  | "rebuild"
  // A step threw.
  | "threw";

export type Problem = { rule: Rule; detail: string };

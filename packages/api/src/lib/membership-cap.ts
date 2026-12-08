// room.create's second cap check, inside its insert transaction. The first count runs
// before the transaction, so parallel creates can all pass it; this one runs after the
// create's own Membership row is written. SQLite has one writer, so it sees every
// committed Membership, and throwing rolls the over-cap create back.

/** A parallel create took the last slot; `count` is the user's Memberships without this one. */
export class CapTaken extends Error {
  readonly count: number;

  constructor(count: number) {
    super("membership_cap_taken");
    this.count = count;
  }
}

/** Throws CapTaken when `countWithThisOne` (Memberships, this create's included) passes `cap`. */
export async function assertWithinCap(
  countWithThisOne: () => Promise<number>,
  cap: number,
): Promise<void> {
  const counted = await countWithThisOne();

  if (counted > cap) {
    throw new CapTaken(counted - 1);
  }
}

/** Runs the create; a CapTaken from its transaction becomes `refuse(count)` (the cap error). */
export async function refusingCapTaken<T>(
  create: () => Promise<T>,
  refuse: (count: number) => Promise<never>,
): Promise<T> {
  try {
    return await create();
  } catch (error) {
    if (error instanceof CapTaken) {
      return refuse(error.count);
    }

    throw error;
  }
}

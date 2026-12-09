// A seeded generator (mulberry32): the same seed gives the same run, so a
// failing seed replays exactly.
export type Rng = {
  // In [0, 1), like Math.random.
  next: () => number;
  // An integer in [0, n).
  int: (n: number) => number;
  pick: <T>(items: ReadonlyArray<T>) => T;
  // One of the choices, in proportion to its weight.
  weighted: <K>(choices: ReadonlyArray<readonly [K, number]>) => K;
};

export function seededRng(seed: number): Rng {
  let a = seed >>> 0;

  const next = (): number => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };

  const int = (n: number): number => Math.floor(next() * n);

  return {
    next,
    int,
    pick: (items) => {
      const item = items[int(items.length)];

      if (item === undefined) {
        throw new Error("pick from an empty list");
      }

      return item;
    },
    weighted: (choices) => {
      const total = choices.reduce((sum, [, weight]) => sum + weight, 0);
      let roll = next() * total;

      for (const [choice, weight] of choices) {
        roll -= weight;

        if (roll < 0) {
          return choice;
        }
      }

      const last = choices.at(-1);

      if (last === undefined) {
        throw new Error("weighted choice from an empty list");
      }

      return last[0];
    },
  };
}

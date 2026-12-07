import type { Difficulty } from "@projects/tic-tac-toe/engine";

const DIFFICULTIES: ReadonlyArray<Difficulty> = ["easy", "medium", "hard"];

// `/tic-tac-toe`'s search: the bot's difficulty.
export type TicTacToeSearch = { difficulty: Difficulty };

// Takes the raw search TanStack Router parsed from the URL. Checked by hand, not with arktype,
// so the app's entry chunk (which holds every route's validateSearch) carries no validator runtime.
export function validateTicTacToeSearch(search: {
  readonly difficulty?: unknown;
}): TicTacToeSearch {
  const difficulty = DIFFICULTIES.find((level) => level === search["difficulty"]);

  return { difficulty: difficulty ?? "easy" };
}

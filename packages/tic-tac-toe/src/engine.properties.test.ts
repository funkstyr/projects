import { describe, expect, it } from "vitest";

import { applyMove, emptyBoard, legalMoves, nextAiMove, status } from "./engine";
import type { Board, Side } from "./engine";

// Hard with no slip (the random source never falls under the slip chance), played against
// every possible opponent move from the empty board, as X and as O. Tic-tac-toe's whole tree
// is small enough to walk.

const NEVER_SLIP = () => 0.99;

const other = (side: Side): Side => (side === "X" ? "O" : "X");

function show(board: Board): string {
  return board.map((cell) => cell ?? "-").join("");
}

// A move that wins on the spot for `side`, if the board has one.
function winningMoves(board: Board, side: Side): Array<number> {
  return legalMoves(board).filter((move) => {
    const after = status(applyMove(board, move, side));

    return after.kind === "won" && after.winner === side;
  });
}

// Every way the AI's games can go wrong from `board`, with `toMove` to play.
function problems(board: Board, toMove: Side, ai: Side): Array<string> {
  const now = status(board);

  if (now.kind === "won") {
    return now.winner === ai ? [] : [`the AI (${ai}) lost: ${show(board)}`];
  }

  if (now.kind === "draw") {
    return [];
  }

  if (toMove === ai) {
    const move = nextAiMove(board, ai, "hard", NEVER_SLIP);
    const wins = winningMoves(board, ai);

    const missed =
      wins.length > 0 && !wins.includes(move)
        ? [`the AI (${ai}) played ${move}, not a win in ${wins.join("/")}: ${show(board)}`]
        : [];

    return [...missed, ...problems(applyMove(board, move, ai), other(ai), ai)];
  }

  return legalMoves(board).flatMap((move) =>
    problems(applyMove(board, move, toMove), other(toMove), ai),
  );
}

describe("Hard, against every opponent", () => {
  it.each<Side>(["X", "O"])("never loses and always takes a win, playing %s", (ai) => {
    expect(problems(emptyBoard(), "X", ai)).toEqual([]);
  });
});

describe("the random source", () => {
  it("decides Easy's move: the lowest draw takes the first legal cell, the highest the last", () => {
    expect(nextAiMove(emptyBoard(), "O", "easy", () => 0)).toBe(0);
    expect(nextAiMove(emptyBoard(), "O", "easy", () => 0.999)).toBe(8);
  });

  it("makes Hard slip to a random cell when it falls under the slip chance", () => {
    // X wins at 5; a slip with the lowest draw takes the first free cell, 0, instead.
    const board: Board = [null, "O", "O", "X", "X", null, null, null, null];

    expect(nextAiMove(board, "X", "hard", NEVER_SLIP)).toBe(5);
    expect(nextAiMove(board, "X", "hard", () => 0)).toBe(0);
  });
});

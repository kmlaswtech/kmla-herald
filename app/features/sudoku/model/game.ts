import type { SudokuPuzzle } from "./puzzle";
import { peers, units } from "./rating";

export interface Board {
  /** The reader's numbers; 0 is empty, and printed squares stay 0 here. */
  values: number[];
  /** Small pencil notes per square, as bit masks. */
  notes: number[];
}
export interface Game extends Board {
  mistakes: number;
  history: Board[];
}
export type Move =
  | { type: "enter" | "note"; cell: number; digit: number }
  | { type: "erase"; cell: number }
  | { type: "undo" };

/** What a move is worth showing. `finished` is the squares of the lines and blocks it completed. */
export type Moment =
  | { type: "right"; cell: number; digit: number; finished: number[] }
  | { type: "wrong"; cell: number; digit: number; lost: boolean }
  | { type: "solved"; cell: number; digit: number };

export interface Streak {
  /** The latest puzzle day played, won or lost. */
  day: string;
  /** Days played in a row up to that day. */
  count: number;
  best: number;
}

const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function newGame(puzzle: SudokuPuzzle): Game {
  const empty = Array.from(puzzle.givens, () => 0);
  return { values: empty, notes: empty, mistakes: 0, history: [] };
}

/** The number showing in a square, printed or entered; 0 when it is empty. */
export function shownDigit(puzzle: SudokuPuzzle, game: Board, cell: number) {
  return Number(puzzle.givens[cell]) || game.values[cell];
}

export function isWrong(puzzle: SudokuPuzzle, game: Board, cell: number) {
  return (
    game.values[cell] !== 0 &&
    game.values[cell] !== Number(puzzle.solution[cell])
  );
}

export function isSolved(puzzle: SudokuPuzzle, game: Board) {
  return Array.from(
    puzzle.solution,
    (digit, cell) => shownDigit(puzzle, game, cell) === Number(digit),
  ).every(Boolean);
}

export function notesOf(game: Board, cell: number) {
  return digits.filter((digit) => game.notes[cell] & (1 << digit));
}

/** Each wrong number costs one. Undoing it does not give the heart back. */
export const allHearts = 4;

export function heartsLeft(game: Game) {
  return Math.max(0, allHearts - game.mistakes);
}

export function isOver(puzzle: SudokuPuzzle, game: Game) {
  return isSolved(puzzle, game) || heartsLeft(game) === 0;
}

/** How many of each number are still to be placed; index 0 is unused. */
export function digitsLeft(puzzle: SudokuPuzzle, game: Board) {
  const left = [0, 9, 9, 9, 9, 9, 9, 9, 9, 9];
  for (let cell = 0; cell < 81; cell++) {
    const digit = Number(puzzle.solution[cell]);
    if (shownDigit(puzzle, game, cell) === digit) left[digit]--;
  }
  return left;
}

/** Returns the same object when a move changes nothing. */
export function play(puzzle: SudokuPuzzle, game: Game, move: Move): Game {
  if (isOver(puzzle, game)) return game;
  if (move.type === "undo") {
    const previous = game.history.at(-1);
    return previous
      ? { ...game, ...previous, history: game.history.slice(0, -1) }
      : game;
  }

  const { cell } = move;
  const current = game.values[cell];
  if (puzzle.givens[cell] !== "0") return game;
  if (move.type === "note" && current) return game;
  if (move.type === "erase" && !current && !game.notes[cell]) return game;

  const values = [...game.values];
  const notes = [...game.notes];
  let { mistakes } = game;
  if (move.type === "note") {
    notes[cell] ^= 1 << move.digit;
  } else if (move.type === "erase" || current === move.digit) {
    values[cell] = 0;
    notes[cell] = 0;
  } else {
    values[cell] = move.digit;
    notes[cell] = 0;
    if (move.digit === Number(puzzle.solution[cell])) {
      for (const peer of peers[cell]) notes[peer] &= ~(1 << move.digit);
    } else {
      mistakes++;
    }
  }
  const { values: oldValues, notes: oldNotes } = game;
  return {
    values,
    notes,
    mistakes,
    history: [...game.history, { values: oldValues, notes: oldNotes }],
  };
}

/** Null unless the move put a new number on the board. */
export function momentOf(
  puzzle: SudokuPuzzle,
  before: Game,
  after: Game,
  move: Move,
): Moment | null {
  if (move.type !== "enter") return null;
  const { cell, digit } = move;
  if (after.values[cell] !== digit || before.values[cell] === digit)
    return null;
  if (isWrong(puzzle, after, cell))
    return { type: "wrong", cell, digit, lost: heartsLeft(after) === 0 };
  if (isSolved(puzzle, after)) return { type: "solved", cell, digit };
  const finished = units
    .filter((unit) => unit.includes(cell))
    .filter((unit) =>
      unit.every(
        (other) =>
          shownDigit(puzzle, after, other) === Number(puzzle.solution[other]),
      ),
    )
    .flat();
  return {
    type: "right",
    cell,
    digit,
    finished: [...new Set(finished)].sort((a, b) => a - b),
  };
}

export function nextStreak(previous: Streak | undefined, day: string): Streak {
  // Days compare as text. Yesterday's puzzle may still be open in another tab.
  if (previous && previous.day >= day) return previous;
  const count = previous?.day === dayBefore(day) ? previous.count + 1 : 1;
  return { day, count, best: Math.max(count, previous?.best ?? 0) };
}

/** Days in a row as of today; a streak survives until today's puzzle has also been missed. */
export function currentStreak(streak: Streak | undefined, today: string) {
  return streak && streak.day >= dayBefore(today) ? streak.count : 0;
}

function dayBefore(day: string) {
  return new Date(Date.parse(day) - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export function sudokuTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = String(Math.floor(seconds) % 60).padStart(2, "0");
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${minutes}:${rest}`;
}

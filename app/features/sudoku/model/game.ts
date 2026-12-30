import type { SudokuPuzzle } from "./puzzle";
import { peers } from "./rating";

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

export interface Streak {
  day: string;
  count: number;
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
  if (isSolved(puzzle, game)) return game;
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

export function nextStreak(previous: Streak | undefined, day: string): Streak {
  if (previous?.day === day) return previous;
  const yesterday = new Date(Date.parse(day) - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return { day, count: previous?.day === yesterday ? previous.count + 1 : 1 };
}

export function sudokuTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = String(Math.floor(seconds) % 60).padStart(2, "0");
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${minutes}:${rest}`;
}

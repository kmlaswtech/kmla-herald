import { newGame, nextStreak, type Game, type Streak } from "../model/game";
import type { SudokuPuzzle } from "../model/puzzle";

// Progress never leaves this browser. Blocked or damaged storage only means starting fresh.
const gameKey = "herald-sudoku-v1";
const streakKey = "herald-sudoku-streak-v1";

function read(key: string): Record<string, unknown> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "");
    return typeof saved === "object" && saved
      ? (saved as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows may refuse; the game still works until the tab closes.
  }
}

const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0;

const isCells = (value: unknown, most: number): value is number[] =>
  Array.isArray(value) &&
  value.length === 81 &&
  value.every((cell) => isCount(cell) && cell <= most);

export function loadGame(puzzle: SudokuPuzzle): {
  game: Game;
  seconds: number;
} {
  const { givens, values, notes, mistakes, seconds } = read(gameKey);
  if (
    givens !== puzzle.givens ||
    !isCells(values, 9) ||
    !isCells(notes, 0b1111111110) ||
    !isCount(mistakes) ||
    !isCount(seconds)
  )
    return { game: newGame(puzzle), seconds: 0 };
  return { game: { values, notes, mistakes, history: [] }, seconds };
}

export function saveGame(puzzle: SudokuPuzzle, game: Game, seconds: number) {
  const { values, notes, mistakes } = game;
  write(gameKey, { givens: puzzle.givens, values, notes, mistakes, seconds });
}

export function loadStreak(): Streak | undefined {
  const { day, count, best } = read(streakKey);
  return typeof day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    isCount(count)
    ? { day, count, best: isCount(best) ? Math.max(best, count) : count }
    : undefined;
}

/** Taking part keeps the streak going, whether or not the puzzle gets solved. */
export function recordPlay(day: string): Streak {
  const streak = nextStreak(loadStreak(), day);
  write(streakKey, streak);
  return streak;
}

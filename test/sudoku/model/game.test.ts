import { describe, expect, it } from "vitest";
import {
  currentStreak,
  digitsLeft,
  heartsLeft,
  isOver,
  isSolved,
  newGame,
  nextStreak,
  notesOf,
  play,
  sudokuTime,
  type Game,
  type Move,
} from "../../../app/features/sudoku/model/game";
import { dailySudoku } from "../../../app/features/sudoku/model/puzzle";

const puzzle = dailySudoku("2027-03-02");
const answer = (cell: number) => Number(puzzle.solution[cell]);
const wrong = (cell: number) => (answer(cell) % 9) + 1;
const blanks = [...puzzle.givens].flatMap((digit, cell) =>
  digit === "0" ? [cell] : [],
);
const [first] = blanks;
const given = [...puzzle.givens].findIndex((digit) => digit !== "0");
const run = (moves: Move[], game: Game = newGame(puzzle)) =>
  moves.reduce((state, move) => play(puzzle, state, move), game);
const enter = (cell: number, digit: number): Move => ({
  type: "enter",
  cell,
  digit,
});
const note = (cell: number, digit: number): Move => ({
  type: "note",
  cell,
  digit,
});

describe("playing the sudoku", () => {
  it("fills a blank square but never changes a printed number", () => {
    expect(run([enter(first, answer(first))]).values[first]).toBe(
      answer(first),
    );
    const before = newGame(puzzle);
    expect(run([enter(given, wrong(given))], before)).toBe(before);
    expect(run([{ type: "erase", cell: given }], before)).toBe(before);
  });

  it("clears a square when its own number is entered again", () => {
    const game = run([
      enter(first, answer(first)),
      enter(first, answer(first)),
    ]);
    expect(game.values[first]).toBe(0);
  });

  it("counts each wrong number once, even after undo", () => {
    const game = run([
      enter(first, wrong(first)),
      { type: "undo" },
      enter(first, answer(first)),
    ]);
    expect(game.mistakes).toBe(1);
    expect(game.values[first]).toBe(answer(first));
  });

  it("keeps small notes and toggles them", () => {
    const game = run([note(first, 3), note(first, 7), note(first, 3)]);
    expect(notesOf(game, first)).toEqual([7]);
    expect(notesOf(run([{ type: "erase", cell: first }], game), first)).toEqual(
      [],
    );
  });

  it("removes a placed number from notes it rules out, and undo restores them", () => {
    const row = Math.floor(first / 9);
    const neighbour = blanks.find(
      (cell) => cell !== first && Math.floor(cell / 9) === row,
    )!;
    const noted = run([note(neighbour, answer(first)), note(first, 1)]);
    const placed = run([enter(first, answer(first))], noted);
    expect(notesOf(placed, neighbour)).toEqual([]);
    const undone = run([{ type: "undo" }], placed);
    expect(notesOf(undone, neighbour)).toEqual([answer(first)]);
    expect(notesOf(undone, first)).toEqual([1]);
  });

  it("keeps neighbouring notes when the number is wrong", () => {
    const row = Math.floor(first / 9);
    const neighbour = blanks.find(
      (cell) => cell !== first && Math.floor(cell / 9) === row,
    )!;
    const game = run([
      note(neighbour, wrong(first)),
      enter(first, wrong(first)),
    ]);
    expect(notesOf(game, neighbour)).toEqual([wrong(first)]);
  });

  it("is solved only when every square is right, and then stops changing", () => {
    const almost = run(
      blanks.slice(1).map((cell) => enter(cell, answer(cell))),
    );
    expect(isSolved(puzzle, almost)).toBe(false);
    expect(isSolved(puzzle, run([enter(first, wrong(first))], almost))).toBe(
      false,
    );
    const solved = run([enter(first, answer(first))], almost);
    expect(isSolved(puzzle, solved)).toBe(true);
    expect(run([{ type: "undo" }], solved)).toBe(solved);
    expect(run([enter(first, wrong(first))], solved)).toBe(solved);
  });

  it("takes a heart for each wrong number and ends the game at the fourth", () => {
    expect(heartsLeft(newGame(puzzle))).toBe(4);
    const slips = blanks.slice(0, 3).map((cell) => enter(cell, wrong(cell)));
    const hanging = run(slips);
    expect(heartsLeft(hanging)).toBe(1);
    expect(isOver(puzzle, hanging)).toBe(false);
    // Notes and right numbers cost nothing.
    const careful = run(
      [note(blanks[4], wrong(blanks[4])), enter(blanks[5], answer(blanks[5]))],
      hanging,
    );
    expect(heartsLeft(careful)).toBe(1);

    const out = run([enter(blanks[3], wrong(blanks[3]))], careful);
    expect(heartsLeft(out)).toBe(0);
    expect(isOver(puzzle, out)).toBe(true);
    expect(isSolved(puzzle, out)).toBe(false);
    expect(run([{ type: "undo" }], out)).toBe(out);
    expect(run([enter(first, answer(first))], out)).toBe(out);
  });

  it("counts how many of each number are still missing", () => {
    const left = digitsLeft(puzzle, newGame(puzzle));
    expect(left[answer(first)]).toBe(
      blanks.filter((cell) => answer(cell) === answer(first)).length,
    );
    const after = digitsLeft(puzzle, run([enter(first, answer(first))]));
    expect(after[answer(first)]).toBe(left[answer(first)] - 1);
    // A wrong number does not use one up.
    expect(digitsLeft(puzzle, run([enter(first, wrong(first))]))).toEqual(left);
  });
});

describe("streaks and times", () => {
  it.each([
    ["the first solve", undefined, 1, 1],
    ["the next day", { day: "2027-02-28", count: 4, best: 4 }, 5, 5],
    ["below an older best", { day: "2027-02-28", count: 4, best: 9 }, 5, 9],
    ["a missed day", { day: "2027-02-27", count: 4, best: 4 }, 1, 4],
    ["the same day again", { day: "2027-03-01", count: 4, best: 6 }, 4, 6],
  ])("after %s the streak is right", (_, previous, count, best) => {
    expect(nextStreak(previous, "2027-03-01")).toEqual({
      day: "2027-03-01",
      count,
      best,
    });
  });

  it("is not reset by finishing yesterday's puzzle after today's", () => {
    const today = { day: "2027-03-01", count: 4, best: 4 };
    expect(nextStreak(today, "2027-02-28")).toBe(today);
  });

  it.each([
    ["2027-03-01", 4],
    // Today's puzzle is still open, so the streak is not lost yet.
    ["2027-03-02", 4],
    ["2027-03-03", 0],
  ])("on %s a streak of 4 from March 1 counts as %i", (today, count) => {
    const streak = { day: "2027-03-01", count: 4, best: 4 };
    expect(currentStreak(streak, today)).toBe(count);
  });

  it("starts at zero", () => {
    expect(currentStreak(undefined, "2027-03-01")).toBe(0);
  });

  it("shows times as minutes and seconds", () => {
    expect(sudokuTime(0)).toBe("0:00");
    expect(sudokuTime(292)).toBe("4:52");
    expect(sudokuTime(3671)).toBe("1:01:11");
  });
});

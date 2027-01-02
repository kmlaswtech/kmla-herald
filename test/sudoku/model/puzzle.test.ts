import { describe, expect, it } from "vitest";
import { koreaDay } from "../../../app/shared/korea-day";
import { dailySudoku } from "../../../app/features/sudoku/model/puzzle";
import { rateSudoku } from "../../../app/features/sudoku/model/rating";

/** Independent brute-force count, so the generator is not checked with its own solver. */
function countSolutions(cells: number[], limit = 2): number {
  let target = -1;
  let choices: number[] = [];
  for (let cell = 0; cell < 81; cell++) {
    if (cells[cell]) continue;
    const row = Math.floor(cell / 9);
    const column = cell % 9;
    const open = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => {
      for (let i = 0; i < 9; i++) {
        const boxCell =
          (row - (row % 3) + Math.floor(i / 3)) * 9 +
          (column - (column % 3) + (i % 3));
        if (
          cells[row * 9 + i] === digit ||
          cells[i * 9 + column] === digit ||
          cells[boxCell] === digit
        )
          return false;
      }
      return true;
    });
    if (target === -1 || open.length < choices.length) {
      target = cell;
      choices = open;
    }
  }
  if (target === -1) return 1;
  let found = 0;
  for (const digit of choices) {
    cells[target] = digit;
    found += countSolutions(cells, limit - found);
    if (found >= limit) break;
  }
  cells[target] = 0;
  return found;
}

/** The puzzles of January 1 and 2, 2027. A reader needed about 13 minutes for each. */
const timed = [
  "106000700079080100040070960094500000650802079000006450038050090002060540005000801",
  "042001030053602000100040000006004002900070005500900100000020003000407690060500420",
];

const days = Array.from({ length: 120 }, (_, index) =>
  new Date(Date.UTC(2027, 0, 1 + index * 7)).toISOString().slice(0, 10),
);

describe("the puzzle day", () => {
  it.each([
    ["2026-12-30T14:59:59Z", "2026-12-30"],
    ["2026-12-30T15:00:00Z", "2026-12-31"],
  ])("changes at midnight in Korea: %s is %s", (instant, day) => {
    expect(koreaDay(new Date(instant))).toBe(day);
  });
});

describe("the daily sudoku", () => {
  const puzzles = days.map(dailySudoku);

  it("is the same for everyone on one day and different the next", () => {
    expect(dailySudoku("2027-03-02")).toEqual(dailySudoku("2027-03-02"));
    expect(new Set(puzzles.map((puzzle) => puzzle.givens)).size).toBe(
      days.length,
    );
  });

  it("leaves alone the puzzle that was out when they became easier", () => {
    expect(dailySudoku("2027-01-02")).toEqual({
      day: "2027-01-02",
      givens: timed[1],
      solution:
        "642781539753692814189345276376154982914278365528963147491826753235417698867539421",
    });
  });

  it("has exactly one solution, and it is the stored one", () => {
    for (const { givens, solution } of puzzles) {
      expect(givens).toMatch(/^[0-9]{81}$/);
      expect(solution).toMatch(/^[1-9]{81}$/);
      expect(countSolutions([...givens].map(Number))).toBe(1);
      expect(countSolutions([...solution].map(Number))).toBe(1);
      [...givens].forEach((digit, cell) => {
        if (digit !== "0") expect(digit).toBe(solution[cell]);
      });
      expect(rateSudoku(givens)?.solution).toBe(solution);
    }
  });

  it("is worth four to six minutes every day and never needs guessing", () => {
    for (const { givens } of puzzles) {
      const rating = rateSudoku(givens);
      expect(rating?.seconds).toBeGreaterThanOrEqual(240);
      expect(rating?.seconds).toBeLessThanOrEqual(360);
      expect(rating?.harderSteps).toBeLessThanOrEqual(1);
      const printed = givens.replaceAll("0", "").length;
      expect(printed).toBeGreaterThanOrEqual(36);
      expect(printed).toBeLessThanOrEqual(44);
    }
  });
});

describe("rating a puzzle", () => {
  it("agrees with how long a real reader took", () => {
    for (const givens of timed) {
      const seconds = rateSudoku(givens)?.seconds;
      expect(seconds).toBeGreaterThanOrEqual(12 * 60);
      expect(seconds).toBeLessThanOrEqual(14 * 60);
    }
  });

  it("rejects a grid that cannot be solved by reasoning", () => {
    expect(rateSudoku("0".repeat(81))).toBeNull();
  });

  it("rejects a grid that breaks the rules", () => {
    expect(rateSudoku(`11${"0".repeat(79)}`)).toBeNull();
  });

  it("expects a sparser grid to take longer", () => {
    const { givens, solution } = dailySudoku("2027-03-02");
    const blank = givens.indexOf("0");
    const easier =
      givens.slice(0, blank) + solution.slice(blank, 60) + givens.slice(60);
    expect(rateSudoku(easier)!.seconds).toBeLessThan(
      rateSudoku(givens)!.seconds,
    );
  });
});

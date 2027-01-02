import { allDigits, peers, rateSudoku } from "./rating";

export interface SudokuPuzzle {
  /** The Korean calendar day, as YYYY-MM-DD. */
  day: string;
  /** 81 digits, left to right and top to bottom; 0 is a blank square. */
  givens: string;
  solution: string;
}

/** Estimated solving time every puzzle must land in, a little inside four to six minutes. */
const shortest = 4.25 * 60;
const longest = 5.75 * 60;
/** Printed numbers, so no day looks much fuller or emptier than another. */
const fewestGivens = 36;
const mostGivens = 44;
/** Hard steps are where readers get stuck, so looking box by box is nearly always enough. */
const maxHarderSteps = 1;

/**
 * Puzzles became easier on this day. It keeps the one already out, so nobody lost their progress.
 * Once the day has passed this can go, with its test.
 */
const alreadyOut: SudokuPuzzle = {
  day: "2027-01-02",
  givens:
    "042001030053602000100040000006004002900070005500900100000020003000407690060500420",
  solution:
    "642781539753692814189345276376154982914278365528963147491826753235417698867539421",
};

/**
 * Builds the day's puzzle. The day is the only input, so every browser makes the same one: any
 * change to this file or to the rating changes the puzzles, including today's.
 */
export function dailySudoku(day: string): SudokuPuzzle {
  if (day === alreadyOut.day) return { ...alreadyOut };
  const random = seededRandom(day);
  for (;;) {
    const givens = removeNumbers(filledGrid(random), random);
    if (givens) return { day, ...givens };
  }
}

/** Empties squares in opposite pairs, as printed sudoku do, until the puzzle is hard enough. */
function removeNumbers(solution: number[], random: () => number) {
  const cells = [...solution];
  for (const cell of shuffled(
    Array.from({ length: 41 }, (_, index) => index),
    random,
  )) {
    const opposite = 80 - cell;
    cells[cell] = cells[opposite] = 0;
    const printed = cells.filter(Boolean).length;
    const rating = printed >= fewestGivens ? rateSudoku(cells.join("")) : null;
    if (
      !rating ||
      rating.seconds > longest ||
      rating.harderSteps > maxHarderSteps
    ) {
      cells[cell] = solution[cell];
      cells[opposite] = solution[opposite];
    } else if (printed <= mostGivens && rating.seconds >= shortest) {
      return { givens: cells.join(""), solution: solution.join("") };
    }
  }
  return null;
}

function filledGrid(random: () => number): number[] {
  const cells = new Array<number>(81).fill(0);
  const fill = (): boolean => {
    let target = -1;
    let choices: number[] = [];
    for (let cell = 0; cell < 81; cell++) {
      if (cells[cell]) continue;
      let open = allDigits;
      for (const peer of peers[cell]) open &= ~(1 << cells[peer]);
      const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
        (digit) => open & (1 << digit),
      );
      if (target === -1 || digits.length < choices.length) {
        target = cell;
        choices = digits;
      }
    }
    if (target === -1) return true;
    for (const digit of shuffled(choices, random)) {
      cells[target] = digit;
      if (fill()) return true;
    }
    cells[target] = 0;
    return false;
  };
  fill();
  return cells;
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let last = result.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [result[last], result[other]] = [result[other], result[last]];
  }
  return result;
}

/** Mulberry32 over an FNV-1a hash: whole-number arithmetic, so all browsers agree. */
function seededRandom(text: string): () => number {
  let state = 0x811c9dc5;
  for (const letter of text)
    state = Math.imul(state ^ letter.charCodeAt(0), 0x01000193);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

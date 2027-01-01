/** Cells 0–80 run left to right, top to bottom. Digit sets are bit masks: bit 1 is the digit 1. */
export const allDigits = 0b1111111110;

const rows = Array.from({ length: 9 }, (_, row) =>
  Array.from({ length: 9 }, (_, i) => row * 9 + i),
);
const columns = Array.from({ length: 9 }, (_, column) =>
  Array.from({ length: 9 }, (_, i) => i * 9 + column),
);
const boxes = Array.from({ length: 9 }, (_, box) =>
  Array.from(
    { length: 9 },
    (_, i) =>
      (Math.floor(box / 3) * 3 + Math.floor(i / 3)) * 9 +
      (box % 3) * 3 +
      (i % 3),
  ),
);
/** Every box, row and column, as the cells in it. */
export const units = [...boxes, ...rows, ...columns];

/** Every cell that shares a row, column or box with this one. */
export const peers = Array.from({ length: 81 }, (_, cell) => [
  ...new Set(
    units
      .filter((unit) => unit.includes(cell))
      .flat()
      .filter((other) => other !== cell),
  ),
]);

/**
 * Seconds a practised player needs to spot one particular step of each kind. With several steps on
 * offer the first is found sooner, so easy stretches go quickly and bottlenecks cost time. These are
 * estimates, not measurements: change them here if readers finish faster or slower than intended.
 */
const secondsToSpot = { box: 13, line: 30, lastDigit: 40, elimination: 55 };
const secondsToFill = 1.5;

export interface SudokuRating {
  solution: string;
  /** Estimated solving time. */
  seconds: number;
  /** Steps that need more than looking for where a number still fits in a box. */
  harderSteps: number;
  /** Steps that only rule numbers out. */
  eliminations: number;
}

const bitCount = (mask: number) => {
  let count = 0;
  for (let rest = mask; rest; rest &= rest - 1) count++;
  return count;
};

/**
 * Solves the way a person does, without guessing. Reaching the end therefore also proves there is
 * only one solution. Returns null for a grid that breaks the rules or needs harder reasoning.
 */
export function rateSudoku(givens: string): SudokuRating | null {
  const values = new Array<number>(81).fill(0);
  const open = new Array<number>(81).fill(allDigits);
  let blanks = 81;

  const place = (cell: number, digit: number) => {
    if (!(open[cell] & (1 << digit))) return false;
    values[cell] = digit;
    open[cell] = 0;
    blanks--;
    for (const peer of peers[cell]) open[peer] &= ~(1 << digit);
    return true;
  };
  for (let cell = 0; cell < 81; cell++) {
    const digit = Number(givens[cell]);
    if (digit && !place(cell, digit)) return null;
  }

  let seconds = 0;
  let harderSteps = 0;
  let eliminations = 0;
  while (blanks) {
    // The easiest way to see each cell that can be filled now.
    const steps = new Map<number, { digit: number; cost: number }>();
    for (let u = 0; u < units.length; u++) {
      let once = 0;
      let twice = 0;
      let placed = 0;
      for (const cell of units[u]) {
        twice |= once & open[cell];
        once |= open[cell];
        if (values[cell]) placed |= 1 << values[cell];
      }
      if ((once | placed) !== allDigits) return null;
      const single = once & ~twice;
      if (!single) continue;
      const cost = u < 9 ? secondsToSpot.box : secondsToSpot.line;
      for (const cell of units[u]) {
        const found = open[cell] & single;
        if (found && !steps.has(cell))
          steps.set(cell, { digit: Math.log2(found & -found), cost });
      }
    }
    for (let cell = 0; cell < 81; cell++) {
      if (!steps.has(cell) && open[cell] && !(open[cell] & (open[cell] - 1)))
        steps.set(cell, {
          digit: Math.log2(open[cell]),
          cost: secondsToSpot.lastDigit,
        });
    }

    if (steps.size) {
      let rate = 0;
      let next: [number, { digit: number; cost: number }] | undefined;
      for (const step of steps) {
        rate += 1 / step[1].cost;
        if (!next || step[1].cost < next[1].cost) next = step;
      }
      if (!next || !place(next[0], next[1].digit)) return null;
      seconds += 1 / rate + secondsToFill;
      if (next[1].cost > secondsToSpot.box) harderSteps++;
    } else {
      if (!eliminate(open)) return null;
      seconds += secondsToSpot.elimination;
      harderSteps++;
      eliminations++;
    }
  }
  return { solution: values.join(""), seconds, harderSteps, eliminations };
}

/** Rules numbers out with one box–line overlap or one pair. False when neither applies. */
function eliminate(open: number[]): boolean {
  const clear = (cells: number[], keep: number[], mask: number) => {
    let changed = false;
    for (const cell of cells) {
      if (keep.includes(cell) || !(open[cell] & mask)) continue;
      open[cell] &= ~mask;
      changed = true;
    }
    return changed;
  };

  for (let a = 0; a < units.length; a++) {
    for (let digit = 1; digit <= 9; digit++) {
      const mask = 1 << digit;
      const spots = units[a].filter((cell) => open[cell] & mask);
      if (spots.length < 2 || spots.length > 3) continue;
      // A box confined to one line, or a line confined to one box.
      const others = a < 9 ? units.slice(9) : boxes;
      for (const other of others) {
        if (
          spots.every((cell) => other.includes(cell)) &&
          clear(other, spots, mask)
        )
          return true;
      }
    }
  }
  for (const unit of units) {
    const pairs = unit.filter((cell) => bitCount(open[cell]) === 2);
    for (const first of pairs) {
      const second = pairs.find(
        (cell) => cell > first && open[cell] === open[first],
      );
      if (second !== undefined && clear(unit, [first, second], open[first]))
        return true;
    }
  }
  return false;
}

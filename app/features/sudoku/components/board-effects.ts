import { allHearts, type Moment } from "../model/game";

/**
 * Everything here is decoration drawn on a layer over the board, so the game underneath is already
 * up to date and never waits. Pieces remove themselves, and leave with the board if it goes.
 */
export interface Stage {
  board: HTMLElement;
  /** Empty, lies over the board and lets clicks through. */
  layer: HTMLElement;
  hearts: HTMLElement;
}

const rowOf = (cell: number) => Math.floor(cell / 9);
const columnOf = (cell: number) => cell % 9;
const fallingPieces = 90;

export function showMoment(
  stage: Stage,
  moment: Moment,
  solution: string,
  heartsLeft: number,
) {
  if (moment.type === "wrong") {
    miss(stage, moment.cell, moment.digit);
    breakHeart(stage.hearts, heartsLeft);
    if (moment.lost) lose(stage);
    return;
  }
  land(stage.board, moment.cell);
  if (moment.type === "solved") {
    solve(stage, moment.cell, solution);
  } else if (moment.finished.length) {
    const steps = (cell: number) =>
      Math.max(
        Math.abs(rowOf(cell) - rowOf(moment.cell)),
        Math.abs(columnOf(cell) - columnOf(moment.cell)),
      );
    for (const cell of moment.finished)
      flip(stage.layer, cell, solution[cell], 760, 120 + steps(cell) * 55);
    // A lone row, column or block is nine squares.
    thump(stage.board, moment.finished.length > 9 ? 1.035 : 1.02, 120);
  }
}

/** The new number drops onto its square. */
function land(board: HTMLElement, cell: number) {
  board
    .querySelector(`[data-cell="${cell}"] .sudoku-digit`)
    ?.animate(
      [
        { transform: "scale(2.4)", opacity: 0 },
        { transform: "scale(0.85)", opacity: 1, offset: 0.7 },
        { transform: "none" },
      ],
      { duration: 210, easing: "ease-out" },
    );
}

/** A solid square with a white number swells over the real one, then fades off it. */
function flip(
  layer: HTMLElement,
  cell: number,
  digit: string,
  duration: number,
  delay: number,
) {
  const { tile, number } = addTile(layer, cell, digit);
  const timing = { duration, delay, easing: "ease-out" };
  show(
    tile,
    [
      { opacity: 0, transform: "scale(0.3)" },
      { opacity: 1, transform: "scale(1.1)", offset: 0.2 },
      { opacity: 1, transform: "none", offset: 0.5 },
      { opacity: 0, transform: "none" },
    ],
    timing,
  );
  number.animate(
    [
      { transform: "none" },
      { transform: "translateY(-20%) scale(1.6)", offset: 0.22 },
      { transform: "scale(1.1)", offset: 0.5 },
      { transform: "none" },
    ],
    timing,
  );
}

function miss({ board, layer }: Stage, cell: number, digit: number) {
  const { tile, number } = addTile(layer, cell, String(digit));
  tile.classList.add("is-miss");
  show(
    tile,
    [
      { opacity: 1, transform: "scale(1.35)" },
      { opacity: 1, transform: "none", offset: 0.55 },
      { opacity: 0, transform: "none" },
    ],
    { duration: 950, easing: "ease-out" },
  );
  number.animate(
    [
      { transform: "scale(1.7)" },
      { transform: "scale(1.15)", offset: 0.55 },
      { transform: "none" },
    ],
    { duration: 950, easing: "ease-out" },
  );
  shake(board, 2.7, 430);
  show(add(layer, "sudoku-alarm"), [{ opacity: 1 }, { opacity: 0 }], {
    duration: 650,
    easing: "ease-out",
  });
}

/** The heart swells, splits down a jagged line, and its halves fall away. */
function breakHeart(hearts: HTMLElement, lost: number) {
  const heart = hearts.querySelectorAll<SVGElement>("svg")[lost];
  if (!heart || lost >= allHearts) return;
  const { left, top } = heart.getBoundingClientRect();
  const home = hearts.getBoundingClientRect();
  for (const side of [-1, 1]) {
    const half = document.createElement("span");
    half.className = `sudoku-heart-half ${side < 0 ? "is-left" : "is-right"}`;
    half.ariaHidden = "true";
    half.style.left = `${left - home.left}px`;
    half.style.top = `${top - home.top}px`;
    const copy = heart.cloneNode(true) as SVGElement;
    copy.removeAttribute("class");
    half.append(copy);
    hearts.append(half);
    copy.animate(
      [
        { transform: "none" },
        { transform: "scale(1.9)", offset: 0.45 },
        { transform: "none" },
      ],
      { duration: 480, delay: 120, easing: "ease-out" },
    );
    show(
      half,
      [
        { transform: "none", opacity: 1 },
        {
          transform: `translateX(${side * 5}px) rotate(${side * 16}deg)`,
          opacity: 1,
          offset: 0.3,
        },
        {
          transform: `translate(${side * 16}px, 44px) rotate(${side * 75}deg)`,
          opacity: 0,
        },
      ],
      { duration: 850, delay: 380, easing: "ease-in" },
    );
  }
}

function lose({ board, layer }: Stage) {
  const start = 1150;
  shake(board, 4.3, 620, start);
  show(
    add(layer, "sudoku-alarm"),
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.01 },
      { opacity: 1, offset: 0.4 },
      { opacity: 0 },
    ],
    { duration: 900, delay: start, easing: "ease-out" },
  );
  board.animate(
    [
      { filter: "none" },
      { filter: "grayscale(1) brightness(0.72)", offset: 0.35 },
      { filter: "none" },
    ],
    { duration: 1500, delay: start, easing: "ease-out" },
  );
  stamp({ board, layer }, "Out of hearts", start);
  // The answers are already in the squares; they come into view one by one.
  const answers = board.querySelectorAll(".is-revealed .sudoku-digit");
  answers.forEach((answer, index) => {
    answer.animate(
      [
        { opacity: 0, transform: "translateY(20%)" },
        { opacity: 1, transform: "none" },
      ],
      {
        duration: 380,
        delay: start + 1350 + index * 30,
        easing: "ease-out",
        fill: "backwards",
      },
    );
  });
}

function solve({ board, layer }: Stage, from: number, solution: string) {
  const distance = (cell: number) =>
    Math.hypot(rowOf(cell) - rowOf(from), columnOf(cell) - columnOf(from));
  const cells = Array.from(solution, (_, cell) => cell);
  // However far it has to go, the wave takes the same time to cross.
  const farthest = Math.max(...cells.map(distance));
  for (const cell of cells)
    flip(
      layer,
      cell,
      solution[cell],
      900,
      150 + (distance(cell) / farthest) * 520,
    );
  thump(board, 1.03, 150);
  stamp({ board, layer }, "Solved!", 1150);
  fall(layer, 1150);
}

function stamp(
  { board, layer }: Omit<Stage, "hearts">,
  words: string,
  delay: number,
) {
  const mark = add(layer, "sudoku-stamp");
  mark.textContent = words;
  // The longer words need smaller letters to fit the board.
  mark.classList.toggle("is-long", words.length > 8);
  const at = (scale: number, turn = -7) => `scale(${scale}) rotate(${turn}deg)`;
  show(
    mark,
    [
      { opacity: 0, transform: at(3, -16) },
      { opacity: 1, transform: at(0.92), offset: 0.11 },
      { opacity: 1, transform: at(1), offset: 0.16 },
      { opacity: 1, transform: at(1), offset: 0.84 },
      { opacity: 0, transform: at(0.9) },
    ],
    { duration: 2100, delay, easing: "ease-out" },
  );
  thump(board, 1.05, delay + 200);
}

/** The season's snow, petals or leaves; the style sheet gives them shape and color. */
function fall(layer: HTMLElement, delay: number) {
  const height = layer.clientHeight + 40;
  for (let index = 0; index < fallingPieces; index++) {
    const shade = ["", " is-light", " is-dark"][index % 3];
    const piece = add(layer, `sudoku-piece${shade}`);
    const sway = (Math.random() - 0.5) * 90;
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.setProperty("--size", `${8 + Math.random() * 10}px`);
    show(
      piece,
      [
        { transform: "none" },
        {
          transform: `translate(${sway}px, ${height / 2}px) rotate(${sway * 3}deg)`,
        },
        {
          transform: `translate(${sway * 0.3}px, ${height}px) rotate(${sway * 6}deg)`,
        },
      ],
      {
        duration: 1900 + Math.random() * 1500,
        delay: delay + Math.random() * 1100,
      },
    );
  }
}

function thump(board: HTMLElement, size: number, delay: number) {
  board.animate(
    [
      { transform: "none" },
      { transform: `scale(${size})`, offset: 0.35 },
      { transform: "none" },
    ],
    { duration: 320, delay, easing: "ease-out" },
  );
}

/** `reach` is a percentage of the board's width. */
function shake(board: HTMLElement, reach: number, duration: number, delay = 0) {
  board.animate(
    [0, -1, 1, -0.8, 0.6, -0.3, 0].map((part) => ({
      transform: `translateX(${part * reach}%)`,
    })),
    { duration, delay },
  );
}

function add(layer: HTMLElement, className: string) {
  const piece = document.createElement("span");
  piece.className = className;
  layer.append(piece);
  return piece;
}

function addTile(layer: HTMLElement, cell: number, digit: string) {
  const tile = add(layer, "sudoku-tile");
  tile.style.gridArea = `${rowOf(cell) + 1} / ${columnOf(cell) + 1}`;
  const number = document.createElement("span");
  number.textContent = digit;
  tile.append(number);
  return { tile, number };
}

/** Plays once and clears up, holding the first frame while it waits for its turn. */
function show(
  piece: HTMLElement,
  frames: Keyframe[],
  timing: KeyframeAnimationOptions,
) {
  piece.animate(frames, { ...timing, fill: "both" }).onfinish = () =>
    piece.remove();
}

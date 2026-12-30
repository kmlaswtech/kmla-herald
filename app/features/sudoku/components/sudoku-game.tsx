import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  loadGame,
  loadStreak,
  recordSolve,
  saveGame,
} from "../data/saved-game";
import {
  digitsLeft,
  isSolved,
  isWrong,
  notesOf,
  play,
  shownDigit,
  sudokuTime,
  type Game,
  type Move,
} from "../model/game";
import { koreaDay, type SudokuPuzzle } from "../model/puzzle";
import { peers } from "../model/rating";
import { SudokuPage } from "./sudoku-page";
import { SudokuResult } from "./sudoku-result";

const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const arrows: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Rendered only in the browser, so it can start from the game saved there. */
export function SudokuGame({
  puzzle,
  onNewDay,
}: {
  puzzle: SudokuPuzzle;
  onNewDay: () => void;
}) {
  const [saved] = useState(() => loadGame(puzzle));
  const [game, setGame] = useState(saved.game);
  const [seconds, setSeconds] = useState(saved.seconds);
  const [streak, setStreak] = useState(loadStreak);
  const [selected, setSelected] = useState(() => puzzle.givens.indexOf("0"));
  const [noting, setNoting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [justSolved, setJustSolved] = useState(false);
  const board = useRef<HTMLDivElement>(null);

  const solved = isSolved(puzzle, game);
  const playing = !solved && !paused;

  const move = (next: Move) => {
    if (!playing) return;
    const after = play(puzzle, game, next);
    setGame(after);
    if (isSolved(puzzle, after)) {
      setStreak(recordSolve(puzzle.day));
      setJustSolved(true);
    }
  };
  const enter = (digit: number, asNote = noting) =>
    move({ type: asNote ? "note" : "enter", cell: selected, digit });

  useEffect(() => {
    saveGame(puzzle, game, seconds);
  }, [puzzle, game, seconds]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (!document.hidden) setSeconds((now) => now + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [playing]);

  // Someone in the middle of yesterday's puzzle may finish it.
  const returned = useEffectEvent(() => {
    const started = game.history.length > 0 || game.values.some(Boolean);
    if (
      !document.hidden &&
      (solved || !started) &&
      koreaDay(new Date()) !== puzzle.day
    )
      onNewDay();
  });

  // Keys work without first focusing the board.
  const pressed = useEffectEvent((event: KeyboardEvent) => {
    if (!playing || event.altKey) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key !== "z" || event.shiftKey) return;
      move({ type: "undo" });
    } else if (event.key in arrows) {
      const [down, right] = arrows[event.key];
      const row = (Math.floor(selected / 9) + down + 9) % 9;
      const next = row * 9 + (((selected % 9) + right + 9) % 9);
      setSelected(next);
      if (board.current?.contains(document.activeElement))
        board.current
          .querySelector<HTMLElement>(`[data-cell="${next}"]`)
          ?.focus();
    } else if (/^(Digit|Numpad)[1-9]$/.test(event.code)) {
      // `code` still names the number while Shift is held for a note.
      enter(Number(event.code.at(-1)), noting !== event.shiftKey);
    } else if (/^[1-9]$/.test(key)) {
      enter(Number(key));
    } else if (key === "backspace" || key === "delete" || key === "0") {
      move({ type: "erase", cell: selected });
    } else if (key === "n") {
      setNoting(!noting);
    } else {
      return;
    }
    event.preventDefault();
  });

  useEffect(() => {
    const onReturn = () => returned();
    const onKey = (event: KeyboardEvent) => pressed(event);
    document.addEventListener("visibilitychange", onReturn);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const left = digitsLeft(puzzle, game);
  return (
    <SudokuPage
      day={puzzle.day}
      clock={
        <>
          <span role="timer" aria-label="Your time">
            {sudokuTime(seconds)}
          </span>
          {!solved && (
            <button
              type="button"
              className="sudoku-pause"
              aria-label={paused ? "Resume" : "Pause"}
              onClick={() => setPaused(!paused)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                {paused ? (
                  <path d="M8 5l11 7-11 7z" />
                ) : (
                  <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
                )}
              </svg>
            </button>
          )}
        </>
      }
    >
      {paused ? (
        <div className="sudoku-board is-paused">
          <button
            type="button"
            className="sudoku-key sudoku-resume"
            onClick={() => setPaused(false)}
          >
            Resume
          </button>
        </div>
      ) : (
        <SudokuBoard
          ref={board}
          puzzle={puzzle}
          game={game}
          selected={solved ? null : selected}
          onSelect={setSelected}
        />
      )}
      <div className="sudoku-side">
        {solved ? (
          <SudokuResult
            day={puzzle.day}
            seconds={seconds}
            mistakes={game.mistakes}
            streak={streak?.day === puzzle.day ? streak.count : 1}
            takeFocus={justSolved}
          />
        ) : (
          <>
            <div className="sudoku-tools">
              <button
                type="button"
                className="sudoku-key"
                disabled={paused || !game.history.length}
                onClick={() => move({ type: "undo" })}
              >
                Undo
              </button>
              <button
                type="button"
                className="sudoku-key"
                aria-pressed={noting}
                disabled={paused}
                onClick={() => setNoting(!noting)}
              >
                Notes {noting ? "on" : "off"}
              </button>
            </div>
            <div className="sudoku-pad" role="group" aria-label="Numbers">
              {digits.map((digit) => (
                <button
                  type="button"
                  className="sudoku-key"
                  key={digit}
                  aria-label={`${noting ? "Note " : ""}${digit}, ${left[digit]} left`}
                  disabled={paused || !left[digit]}
                  onClick={() => enter(digit)}
                >
                  <span className={noting ? "is-note" : undefined}>
                    {digit}
                  </span>
                  <small>{left[digit] || "✓"}</small>
                </button>
              ))}
              <button
                type="button"
                className="sudoku-key sudoku-erase"
                disabled={paused}
                onClick={() => move({ type: "erase", cell: selected })}
              >
                Erase
              </button>
            </div>
            <p className="small-note sudoku-help">
              Pick a square, then a number. Wrong numbers turn red.
              <span>
                The small number on a button is how many are left to place.
              </span>
              <span>
                Keyboard: arrows to move, 1–9 to fill, N for notes, Backspace to
                erase.
              </span>
            </p>
          </>
        )}
      </div>
    </SudokuPage>
  );
}

function SudokuBoard({
  ref,
  puzzle,
  game,
  selected,
  onSelect,
}: {
  ref: RefObject<HTMLDivElement | null>;
  puzzle: SudokuPuzzle;
  game: Game;
  /** Null once the puzzle is solved. */
  selected: number | null;
  onSelect: (cell: number) => void;
}) {
  const picked = selected === null ? 0 : shownDigit(puzzle, game, selected);
  return (
    <div className="sudoku-board" role="grid" aria-label="Sudoku" ref={ref}>
      {Array.from({ length: 9 }, (_, row) => (
        <div role="row" className="sudoku-row" key={row}>
          {Array.from({ length: 9 }, (_, column) => {
            const cell = row * 9 + column;
            const digit = shownDigit(puzzle, game, cell);
            const wrong = isWrong(puzzle, game, cell);
            const notes = digit ? [] : notesOf(game, cell);
            const printed = puzzle.givens[cell] !== "0";
            const classes = [
              "sudoku-cell",
              printed ? "is-printed" : "",
              wrong ? "is-wrong" : "",
              cell === selected
                ? "is-selected"
                : digit && digit === picked
                  ? "is-same"
                  : selected !== null && peers[selected].includes(cell)
                    ? "is-seen"
                    : "",
            ];
            const content = digit
              ? `${digit}${printed ? ", printed" : wrong ? ", wrong" : ""}`
              : notes.length
                ? `notes ${notes.join(" ")}`
                : "empty";
            return (
              <button
                type="button"
                role="gridcell"
                key={cell}
                data-cell={cell}
                className={classes.filter(Boolean).join(" ")}
                tabIndex={cell === (selected ?? 0) ? 0 : -1}
                aria-selected={cell === selected}
                aria-label={`Row ${row + 1}, column ${column + 1}, ${content}`}
                onClick={() => onSelect(cell)}
              >
                {digit ||
                  (notes.length > 0 && (
                    <span className="sudoku-notes">
                      {digits.map((note) => (
                        <span
                          key={note}
                          className={note === picked ? "is-picked" : undefined}
                        >
                          {notes.includes(note) ? note : ""}
                        </span>
                      ))}
                    </span>
                  ))}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

import { useState, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { loadGame, loadStreak } from "../data/saved-game";
import {
  currentStreak,
  isOver,
  isSolved,
  isWrong,
  shownDigit,
} from "../model/game";
import { dailySudoku } from "../model/puzzle";
import { StreakBadge } from "./streak-badge";

/** The front page's way into the daily puzzle, showing today's board as this reader left it. */
export function SudokuCard({ day }: { day: string }) {
  // The board and streak come from the browser, so the server sends an empty grid of the same size.
  const inBrowser = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  return inBrowser ? <TodaysCard key={day} day={day} /> : <CardLayout />;
}

function TodaysCard({ day }: { day: string }) {
  const [{ puzzle, game, streak }] = useState(() => {
    const today = dailySudoku(day);
    return {
      puzzle: today,
      game: loadGame(today).game,
      streak: currentStreak(loadStreak(), day),
    };
  });
  const solved = isSolved(puzzle, game);
  const over = isOver(puzzle, game);
  return (
    <CardLayout
      cells={Array.from({ length: 81 }, (_, cell) => (
        <span
          key={cell}
          className={[
            "sudoku-cell",
            puzzle.givens[cell] !== "0" && "is-printed",
            isWrong(puzzle, game, cell) && "is-wrong",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {shownDigit(puzzle, game, cell) || ""}
        </span>
      ))}
      streak={<StreakBadge days={streak} />}
      note={
        solved
          ? "Solved! The next puzzle arrives at midnight."
          : over
            ? "Out of hearts. The next puzzle arrives at midnight."
            : streak && !game.values.some(Boolean)
              ? "Play today to keep your streak."
              : "One new puzzle every midnight. Takes about five minutes."
      }
      action={
        solved
          ? "See your time"
          : over
            ? "See the answers"
            : game.values.some(Boolean)
              ? "Continue today’s puzzle"
              : undefined
      }
    />
  );
}

function CardLayout({
  cells = Array.from({ length: 81 }, (_, cell) => (
    <span className="sudoku-cell" key={cell} />
  )),
  streak,
  note = "One new puzzle every midnight. Takes about five minutes.",
  action = "Play today’s puzzle",
}: {
  cells?: React.ReactNode;
  streak?: React.ReactNode;
  note?: string;
  action?: string;
}) {
  return (
    <section className="sudoku-card" aria-labelledby="sudoku-card-heading">
      <div className="section-heading">
        <h2 id="sudoku-card-heading">Daily Sudoku</h2>
        {streak}
      </div>
      {/* The button below is the same link, so this one stays out of the way of the keyboard. */}
      <Link
        to="/games"
        className="sudoku-board"
        tabIndex={-1}
        aria-hidden="true"
      >
        {cells}
      </Link>
      <p>{note}</p>
      <Link className="button primary" to="/games">
        {action}
      </Link>
    </section>
  );
}

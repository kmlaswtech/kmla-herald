import { Link } from "react-router";

/** The page around the board; also what shows while the puzzle is being made. */
export function SudokuPage({
  day,
  clock,
  children,
}: {
  day?: string;
  clock?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main id="content" className="sudoku-page">
      <header className="sudoku-header">
        <Link className="text-link" to="/">
          ← Front page
        </Link>
        <div className="sudoku-title">
          <h1>Daily Sudoku</h1>
          {day && <p>{longDay(day)}</p>}
        </div>
        <div className="sudoku-clock">{clock}</div>
      </header>
      <div className="sudoku-play">{children}</div>
    </main>
  );
}

export function SudokuLoading({ day }: { day?: string }) {
  return (
    <SudokuPage day={day}>
      <div className="sudoku-board" aria-hidden="true">
        {Array.from({ length: 81 }, (_, cell) => (
          <span className="sudoku-cell" key={cell} />
        ))}
      </div>
      <div className="sudoku-side">
        <noscript>
          <p>The sudoku needs JavaScript. Turn it on to play.</p>
        </noscript>
      </div>
    </SudokuPage>
  );
}

export function longDay(day: string) {
  return new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(day));
}

import { Link } from "react-router";

/** The front page's way into the daily puzzle. */
export function SudokuCard() {
  return (
    <section className="sudoku-card" aria-labelledby="sudoku-card-heading">
      <div className="section-heading">
        <h2 id="sudoku-card-heading">Daily Sudoku</h2>
      </div>
      <p>One new puzzle every midnight. Takes about five minutes.</p>
      <Link className="button primary" to="/games">
        Play today’s puzzle
      </Link>
    </section>
  );
}

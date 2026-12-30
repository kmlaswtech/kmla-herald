/** A small flame with the number of days played in a row. */
export function StreakBadge({ days }: { days: number }) {
  return (
    <span
      className={days ? "sudoku-streak" : "sudoku-streak is-out"}
      role="img"
      aria-label={`${days}-day streak`}
      title={`${days}-day streak`}
    >
      <svg aria-hidden="true" viewBox="5 1 14 22">
        <path d="M12.6 2c.7 3.4-.7 5.2-2.4 7C8.5 10.8 6 12.9 6 16.2 6 19.6 8.7 22 12 22s6-2.4 6-5.9c0-2.3-1-4.1-2.2-5.7-.2 1.3-.8 2.3-1.8 3 .5-4-.1-8.4-1.4-11.4z" />
      </svg>
      {days}
    </span>
  );
}

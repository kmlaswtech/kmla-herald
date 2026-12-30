import { useEffect, useRef, useState } from "react";
import { allHearts, sudokuTime } from "../model/game";
import { monthDay } from "./sudoku-page";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

export function SudokuResult({
  day,
  solved,
  seconds,
  hearts,
  streak,
  best,
  takeFocus,
}: {
  day: string;
  solved: boolean;
  seconds: number;
  hearts: number;
  streak: number;
  best: number;
  /** The number pad just disappeared, so focus moves here instead of being lost. */
  takeFocus: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [shared, setShared] = useState("");

  useEffect(() => {
    if (takeFocus) heading.current?.focus();
  }, [takeFocus]);

  const share = async () => {
    const text = `Minjok Herald Daily Sudoku, ${monthDay(day)}\n${solved ? "Solved in" : "Out of hearts after"} ${sudokuTime(seconds)} ${"❤️".repeat(hearts)}${"🤍".repeat(allHearts - hearts)}${streak > 1 ? `\n${days(streak)} in a row` : ""}\n${location.origin}/games`;
    try {
      // Phones have a share sheet; on computers copying is what people expect.
      if (matchMedia("(pointer: coarse)").matches && "share" in navigator) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        setShared("Copied. Paste it anywhere.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setShared("This browser would not share it.");
    }
  };

  return (
    <div className="sudoku-result">
      <h2 ref={heading} tabIndex={-1}>
        {solved ? "Solved!" : "Out of hearts"}
      </h2>
      <p className="sudoku-result-time">{sudokuTime(seconds)}</p>
      <p>
        {solved
          ? `With ${hearts} of ${allHearts} hearts left.`
          : "The missing answers are filled in."}
      </p>
      <dl className="sudoku-streaks">
        <div>
          <dt>Streak</dt>
          <dd>{days(streak)}</dd>
        </div>
        <div>
          <dt>Best streak</dt>
          <dd>{days(best)}</dd>
        </div>
      </dl>
      <button
        type="button"
        className="button primary"
        onClick={() => void share()}
      >
        Share your result
      </button>
      <p className="small-note" role="status">
        {shared}
      </p>
      <p className="small-note">
        Play the next puzzle after midnight, Korea time, to keep your streak.
      </p>
    </div>
  );
}

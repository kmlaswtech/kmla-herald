import { useEffect, useRef, useState } from "react";
import { sudokuTime } from "../model/game";
import { longDay } from "./sudoku-page";

export function SudokuResult({
  day,
  seconds,
  mistakes,
  streak,
  takeFocus,
}: {
  day: string;
  seconds: number;
  mistakes: number;
  streak: number;
  /** The number pad just disappeared, so focus moves here instead of being lost. */
  takeFocus: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [shared, setShared] = useState("");
  const made =
    mistakes === 0
      ? "no mistakes"
      : `${mistakes} ${mistakes === 1 ? "mistake" : "mistakes"}`;

  useEffect(() => {
    if (takeFocus) heading.current?.focus();
  }, [takeFocus]);

  const share = async () => {
    const text = `Minjok Herald Daily Sudoku, ${longDay(day)}\nSolved in ${sudokuTime(seconds)} with ${made}\n${location.origin}/games`;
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
        Solved!
      </h2>
      <p className="sudoku-result-time">{sudokuTime(seconds)}</p>
      <p>
        With {made}.{streak > 1 && ` You have solved ${streak} days in a row.`}
      </p>
      <button
        type="button"
        className="button primary"
        onClick={() => void share()}
      >
        Share your time
      </button>
      <p className="small-note" role="status">
        {shared}
      </p>
      <p className="small-note">
        The next puzzle arrives at midnight, Korea time.
      </p>
    </div>
  );
}

import { useRevalidator } from "react-router";
import type { Route } from "./+types/games";
import { useSeasonTheme } from "../features/publication/components/season-theme";
import { publicationMetadata } from "../features/publication/model/metadata";
import { SudokuGame } from "../features/sudoku/components/sudoku-game";
import { SudokuLoading } from "../features/sudoku/components/sudoku-page";
import { dailySudoku } from "../features/sudoku/model/puzzle";
import { koreaDay } from "../shared/korea-day";

// The server only names the day, so a wrong clock on a reader's device changes nothing.
export function loader() {
  return { day: koreaDay(new Date()) };
}

// The browser makes the puzzle, which keeps this work off the Worker's small CPU allowance.
export async function clientLoader({ serverLoader }: Route.ClientLoaderArgs) {
  const { day } = await serverLoader();
  return { day, puzzle: dailySudoku(day) };
}
clientLoader.hydrate = true as const;

export function meta() {
  return publicationMetadata({
    title: "Daily Sudoku",
    description:
      "A new sudoku from the Minjok Herald every midnight. The same puzzle for everyone, in about five minutes.",
    path: "/games",
  });
}

export function HydrateFallback({ loaderData }: Route.HydrateFallbackProps) {
  return <SudokuLoading day={loaderData?.day} />;
}

export default function Games({ loaderData }: Route.ComponentProps) {
  const { puzzle } = loaderData;
  const { revalidate } = useRevalidator();
  const { moving } = useSeasonTheme();
  return (
    <SudokuGame
      key={puzzle.day}
      puzzle={puzzle}
      moving={moving}
      onNewDay={() => void revalidate()}
    />
  );
}

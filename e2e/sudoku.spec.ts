import { expect, test, type Page } from "@playwright/test";
import { dailySudoku, koreaDay } from "../app/features/sudoku/model/puzzle";

const cell = (page: Page, index: number) =>
  page.locator(`[data-cell="${index}"]`);

const today = () => {
  const puzzle = dailySudoku(koreaDay(new Date()));
  const blanks = [...puzzle.givens].flatMap((digit, index) =>
    digit === "0" ? [index] : [],
  );
  return { puzzle, blanks };
};

test("readers can open, solve and share the daily sudoku", async ({ page }) => {
  // Stand in for the clipboard so a local run leaves the computer's own alone.
  let copied = "";
  await page.exposeFunction("keepCopied", (text: string) => {
    copied = text;
  });
  await page.addInitScript(
    "navigator.clipboard.writeText = (text) => window.keepCopied(text)",
  );
  await page.goto("/");
  await page.getByRole("link", { name: "Play today’s puzzle" }).click();
  await expect(page).toHaveURL(/\/games$/);
  const { puzzle, blanks } = today();

  // One mistake with the on-screen buttons, then the rest with the keyboard.
  const [first, ...others] = blanks;
  const answer = Number(puzzle.solution[first]);
  const wrong = (answer % 9) + 1;
  const pad = page.getByRole("group", { name: "Numbers" });
  await cell(page, first).click();
  await pad.getByRole("button", { name: new RegExp(`^${wrong},`) }).click();
  await expect(cell(page, first)).toHaveAccessibleName(/wrong$/);
  await pad.getByRole("button", { name: new RegExp(`^${answer},`) }).click();
  await expect(cell(page, first)).toHaveAccessibleName(
    new RegExp(`, ${answer}$`),
  );
  for (const index of others) {
    await cell(page, index).click();
    await page.keyboard.press(puzzle.solution[index]);
  }

  await expect(page.getByRole("heading", { name: "Solved!" })).toBeFocused();
  await expect(page.getByText("With 1 mistake.")).toBeVisible();
  await page.getByRole("button", { name: "Share your time" }).click();
  await expect(page.getByText("Copied. Paste it anywhere.")).toBeVisible();
  expect(copied).toMatch(/Solved in \d+:\d\d with 1 mistake\n.*\/games$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Solved!" })).toBeVisible();
});

test("the sudoku keeps progress and notes, and pausing hides it", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/games");
  const { puzzle, blanks } = today();
  const [first, second] = blanks;

  await cell(page, first).click();
  await page.keyboard.press("n");
  await page.keyboard.press("3");
  await page.keyboard.press("7");
  await expect(cell(page, first)).toHaveAccessibleName(/notes 3 7$/);
  await page.keyboard.press("n");
  await cell(page, second).click();
  await page.keyboard.press(puzzle.solution[second]);
  await page.keyboard.press("Control+z");
  await expect(cell(page, second)).toHaveAccessibleName(/empty$/);
  await page.keyboard.press(puzzle.solution[second]);
  await expect(page.getByRole("timer")).toHaveText("0:02");

  await page.reload();
  await expect(cell(page, second)).toHaveAccessibleName(
    new RegExp(`, ${puzzle.solution[second]}$`),
  );
  await expect(page.getByRole("timer")).not.toHaveText("0:00");

  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("grid")).toHaveCount(0);
  await page.getByRole("button", { name: "Resume" }).last().click();
  await expect(page.getByRole("grid")).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [width, height] of [
  [320, 568],
  [390, 660],
  [1280, 720],
]) {
  test(`the whole sudoku fits a ${width} by ${height} screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/games");
    await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("group", { name: "Numbers" })).toBeInViewport({
      ratio: 1,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}

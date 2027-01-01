import { expect, test, type Page } from "@playwright/test";
import { dailySudoku } from "../app/features/sudoku/model/puzzle";
import { koreaDay } from "../app/shared/korea-day";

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
  const { puzzle, blanks } = today();
  // Yesterday's streak of two is still alive.
  const yesterday = new Date(Date.parse(puzzle.day) - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  await page.goto("/");
  await page.evaluate(
    (day) =>
      localStorage.setItem(
        "herald-sudoku-streak-v1",
        JSON.stringify({ day, count: 2, best: 6 }),
      ),
    yesterday,
  );
  await page.reload();
  const card = page.getByRole("region", { name: "Daily Sudoku" });
  const thumbnail = card.locator(".sudoku-cell");
  await expect(thumbnail).toHaveText(
    [...puzzle.givens].map((digit) => (digit === "0" ? "" : digit)),
  );
  await expect(card.getByLabel("2-day streak")).toBeVisible();
  await card.getByRole("link", { name: "Play today’s puzzle" }).click();
  await expect(page).toHaveURL(/\/games$/);
  await expect(page.getByLabel("2-day streak")).toBeVisible();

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
  await expect(page.getByText("With 3 of 4 hearts left.")).toBeVisible();
  await page.getByRole("button", { name: "Share your result" }).click();
  await expect(page.getByText("Copied. Paste it anywhere.")).toBeVisible();
  expect(copied).toMatch(
    /Solved in \d+:\d\d ❤️❤️❤️🤍\n3 days in a row\n.*\/games$/,
  );
  await page.reload();
  await expect(page.getByRole("heading", { name: "Solved!" })).toBeVisible();
  await expect(page.getByLabel("3-day streak")).toBeVisible();
  await expect(page.getByRole("definition")).toHaveText(["3 days", "6 days"]);

  // The front page shows the finished board.
  await page.getByRole("link", { name: "← Front page" }).click();
  await expect(thumbnail).toHaveText([...puzzle.solution]);
  await expect(card.getByLabel("3-day streak")).toBeVisible();
  await expect(card.getByRole("link", { name: "See your time" })).toBeVisible();
});

test("four wrong numbers end the game, and playing still counts for the streak", async ({
  page,
}) => {
  await page.goto("/games");
  const { puzzle, blanks } = today();
  const hearts = page.locator(".sudoku-hearts");
  await expect(hearts).toHaveText("4 of 4 hearts left");
  await expect(page.getByLabel("0-day streak")).toBeVisible();
  for (const [slip, index] of blanks.slice(0, 4).entries()) {
    await cell(page, index).click();
    await page.keyboard.press(String((Number(puzzle.solution[index]) % 9) + 1));
    await expect(hearts).toHaveText(`${3 - slip} of 4 hearts left`);
    await expect(page.getByLabel("1-day streak")).toBeVisible();
  }
  await expect(
    page.getByRole("heading", { name: "Out of hearts" }),
  ).toBeFocused();
  await expect(page.locator(".is-revealed")).toHaveCount(blanks.length);
  await expect(page.getByRole("group", { name: "Numbers" })).toHaveCount(0);

  // No second try by reloading.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Out of hearts" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "← Front page" }).click();
  const card = page.getByRole("region", { name: "Daily Sudoku" });
  await expect(card.getByLabel("1-day streak")).toBeVisible();
  await expect(
    card.getByRole("link", { name: "See the answers" }),
  ).toBeVisible();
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

/** The squares still empty in the row that is quickest to finish. */
const shortestRow = (blanks: number[]) =>
  Array.from({ length: 9 }, (_, row) =>
    blanks.filter((index) => Math.floor(index / 9) === row),
  )
    .filter((row) => row.length)
    .sort((a, b) => a.length - b.length)[0];

test("finished lines, mistakes and the last number are animated without holding up play", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 660 });
  await page.goto("/games");
  const { puzzle, blanks } = today();
  const effects = page.locator(".sudoku-effects > *");
  const enter = async (index: number, digit = puzzle.solution[index]) => {
    await cell(page, index).click();
    await page.keyboard.press(digit);
  };

  const row = shortestRow(blanks);
  for (const index of row) await enter(index);
  await expect(page.locator(".sudoku-tile").nth(8)).toBeAttached();

  // The next numbers go in while the last effect is still playing.
  const rest = blanks.filter((index) => !row.includes(index));
  const wrong = String((Number(puzzle.solution[rest[0]]) % 9) + 1);
  await enter(rest[0], wrong);
  await expect(page.locator(".sudoku-tile.is-miss")).toHaveText(wrong);
  await expect(page.locator(".sudoku-heart-half")).toHaveCount(2);
  for (const index of rest) await enter(index);

  await expect(page.getByRole("heading", { name: "Solved!" })).toBeFocused();
  await expect(page.locator(".sudoku-stamp")).toHaveText("Solved!");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  // The last snowflake lands after about six seconds.
  await expect(effects).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator(".sudoku-heart-half")).toHaveCount(0);

  // Coming back to a finished game does not play it again.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Solved!" })).toBeVisible();
  await expect(effects).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** Loses a game while noting whether anything is ever drawn over the board. */
async function loseWatchingEffects(page: Page) {
  await page.goto("/games");
  const { puzzle, blanks } = today();
  await page.locator(".sudoku-effects").evaluate((layer) => {
    new MutationObserver(() => layer.setAttribute("data-used", "")).observe(
      layer,
      { childList: true },
    );
  });
  for (const index of blanks.slice(0, 4)) {
    await cell(page, index).click();
    await page.keyboard.press(String((Number(puzzle.solution[index]) % 9) + 1));
  }
}

test("the sudoku stays still on a device set to reduce motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await loseWatchingEffects(page);
  await expect(
    page.getByRole("heading", { name: "Out of hearts" }),
  ).toBeFocused();
  await expect(page.locator("[data-used]")).toHaveCount(0);
});

test("the Animations switch also covers the sudoku", async ({ page }) => {
  await page.goto("/editions");
  const display = page.getByText("Display", { exact: true });
  const motion = page.getByRole("switch", { name: "Animations" });
  await display.click();
  await motion.click();
  await loseWatchingEffects(page);
  await expect(
    page.getByRole("heading", { name: "Out of hearts" }),
  ).toBeFocused();
  await expect(page.locator("[data-used]")).toHaveCount(0);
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

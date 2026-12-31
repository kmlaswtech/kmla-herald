import { expect, test, type Browser, type Page } from "@playwright/test";

/** The session `scripts/seed.mjs` creates in the sample newspaper. */
const sampleSession = "sample-editor-".padEnd(43, "0");

/** A browser already signed in as the sample editor. */
async function signedIn(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL });
  await context.addCookies([
    { name: "herald-editor", value: sampleSession, url: baseURL! },
  ]);
  return context.newPage();
}

async function fillStory(page: Page, headline: string) {
  await page.getByLabel("Headline").fill(headline);
  await page.getByLabel("Summary").fill("Written in the browser.");
  // Old enough to stay out of the front page's lead.
  await page.getByLabel("Publication date").fill("2020-01-01");
}

async function addCover(page: Page) {
  await page
    .getByLabel("Cover photo", { exact: true })
    .setInputFiles("test/fixtures/media/campus.jpg");
  await expect(page.getByAltText("Current cover photo")).toBeVisible();
}

test("readers without an invitation see and change nothing", async ({
  page,
  request,
  baseURL,
}) => {
  for (const path of [
    "/editor",
    "/editor/stories/between-pages",
    "/editor/people",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/editor\/sign-in$/);
  }
  await expect(page.getByText("ask an editor for a link")).toBeVisible();
  const data = await request.get("/editor/people.data");
  expect(await data.text()).not.toContain("Sample Editor");
  const headers = { Origin: baseURL! };
  const save = await request.post("/editor/stories/between-pages", {
    headers,
    form: { intent: "delete" },
  });
  expect(save.url()).toMatch(/sign-in$/);
  const upload = await request.post("/editor/upload?name=a.pdf", {
    headers,
    data: Buffer.from("%PDF-"),
  });
  expect(upload.status()).toBe(401);
  const draft = await request.get("/articles/unfinished-draft");
  expect(draft.status()).toBe(404);
  expect((await request.get("/articles/between-pages")).status()).toBe(200);
});

test("another site cannot post to the editor or frame it", async ({
  browser,
  baseURL,
}) => {
  const page = await signedIn(browser, baseURL);
  const response = await page.goto("/editor/stories");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  const forged = await page.request.post("/editor/people", {
    headers: { Origin: "https://kmla.online" },
    form: { name: "Intruder" },
  });
  expect([400, 403]).toContain(forged.status());
  await page.goto("/editor/people");
  await expect(page.getByText("Intruder")).toHaveCount(0);
});

test("an editor writes, previews, publishes, edits, deletes and restores a story", async ({
  browser,
  baseURL,
  request,
}) => {
  const page = await signedIn(browser, baseURL);
  await page.goto("/editor");
  await page.getByRole("link", { name: "New story" }).click();
  await fillStory(page, "Life after the festival");

  const text = page.getByRole("textbox", { name: "Story text" });
  await text.click();
  await page.keyboard.type("Plain and ");
  await page.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type("bold");
  await page.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type(" words, see ");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByLabel("Link address").fill("kmla.hs.kr");
  await page.keyboard.press("Enter");
  await page
    .getByLabel("Photos", { exact: true })
    .setInputFiles("test/fixtures/media/library.jpg");
  await page.getByLabel("Photo caption", { exact: true }).fill("The library");

  // Not ready: a cover is missing, and nothing typed is lost.
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(
    page.getByText("Before publishing, add: cover photo."),
  ).toBeVisible();
  await expect(text).toContainText("Plain and bold words");

  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/editor\/stories\/life-after-the-festival$/);
  expect(
    (await request.get("/articles/life-after-the-festival")).status(),
  ).toBe(404);
  await page.goto("/articles/life-after-the-festival");
  await expect(page.getByText("Draft preview.")).toBeVisible();
  await page.goBack();

  await addCover(page);
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  const reader = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  const story = await reader.newPage();
  await story.goto("/articles/life-after-the-festival");
  await expect(story.locator(".article-body strong")).toHaveText("bold");
  await expect(story.getByRole("link", { name: "kmla.hs.kr" })).toHaveAttribute(
    "href",
    "https://kmla.hs.kr",
  );
  const photo = story.getByRole("img", { name: "The library" });
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveJSProperty("complete", true);
  // Redrawn before upload, which also drops where a photo was taken.
  await expect(photo).toHaveAttribute(
    "src",
    /^\/media\/[0-9a-f]{12}\/library\.webp$/,
  );
  await expect(
    story.locator("figcaption", { hasText: "The library" }),
  ).toBeVisible();

  await page.getByLabel("Headline").fill("Life well after the festival");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await story.reload();
  await expect(story.getByRole("heading", { level: 1 })).toHaveText(
    "Life well after the festival",
  );

  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Delete this story" }).click();
  await expect(page).toHaveURL(/\/editor\/stories$/);
  expect((await story.reload())?.status()).toBe(404);

  await page.getByRole("link", { name: "History" }).click();
  await page
    .getByRole("listitem")
    .filter({ hasText: "Sample Editor deleted the story Life well after" })
    .getByRole("link", { name: "Open this version" })
    .click();
  await expect(page.getByText("This is an earlier version.")).toBeVisible();
  await expect(page.getByAltText("The library")).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  expect((await story.reload())?.status()).toBe(200);
  await reader.close();
  await page.context().close();
});

test("a Word file becomes the story's text without leaving the browser whole", async ({
  browser,
  baseURL,
}) => {
  const page = await signedIn(browser, baseURL);
  const uploads: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/editor/upload")) uploads.push(request.url());
  });
  await page.goto("/editor/stories/new");
  await fillStory(page, "Typed in Word");
  await page
    .getByLabel("Word file", { exact: true })
    .setInputFiles("test/fixtures/media/word-story.docx");
  const text = page.getByRole("textbox", { name: "Story text" });
  await expect(text).toContainText("워드로 쓴 기사입니다.");
  await expect(page.getByLabel("Photo caption", { exact: true })).toHaveValue(
    "An interview in progress",
  );
  await addCover(page);
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/typed-in-word$/);
  await page.goto("/articles/typed-in-word");
  const story = page.locator(".article-body");
  await expect(
    story.getByRole("heading", { name: "A second heading" }),
  ).toBeVisible();
  await expect(story.getByRole("link", { name: "the school" })).toHaveAttribute(
    "href",
    "https://kmla.hs.kr",
  );
  await expect(
    story.getByRole("img", { name: "A person in a chair" }),
  ).toBeVisible();
  expect(uploads.length).toBeGreaterThan(0);
  expect(uploads.join()).not.toContain("docx");
  await page.context().close();
});

test("a second editor's save is not overwritten without asking", async ({
  browser,
  baseURL,
}) => {
  const first = await signedIn(browser, baseURL);
  const second = await signedIn(browser, baseURL);
  for (const page of [first, second])
    await page.goto("/editor/stories/a-question-worth-asking");
  await second.getByLabel("Summary").fill("Theirs");
  await second.getByRole("button", { name: "Save changes" }).click();
  await expect(second.getByText("Saved.", { exact: true })).toBeVisible();
  await first.getByLabel("Summary").fill("Mine");
  await first.getByRole("button", { name: "Save changes" }).click();
  await expect(
    first.getByText("Your version has not been saved."),
  ).toBeVisible();
  // Pressing save again is not enough to replace it.
  await first.getByRole("button", { name: "Save changes" }).click();
  await expect(
    first.getByText("Your version has not been saved."),
  ).toBeVisible();
  await first.getByRole("button", { name: "Use mine" }).click();
  await first.getByRole("button", { name: "Save changes" }).click();
  await expect(first.getByText("Saved.", { exact: true })).toBeVisible();
  await second.reload();
  await expect(second.getByLabel("Summary")).toHaveValue("Mine");
  await first.context().close();
  await second.context().close();
});

test("a story typed while signed out stays on the screen", async ({
  browser,
  baseURL,
}) => {
  const page = await signedIn(browser, baseURL);
  await page.goto("/editor/stories/new");
  await fillStory(page, "Typed too long");
  await page.getByRole("textbox", { name: "Story text" }).click();
  await page.keyboard.type("Hours of work");
  await page.context().clearCookies();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("You have been signed out.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Story text" })).toContainText(
    "Hours of work",
  );
  await page.context().close();
});

test("leaving with unsaved words asks first", async ({ browser, baseURL }) => {
  const page = await signedIn(browser, baseURL);
  await page.goto("/editor/stories/new");
  await page.getByRole("textbox", { name: "Story text" }).click();
  await page.keyboard.type("Half a thought");
  await page.getByRole("link", { name: "People" }).click();
  await expect(page.getByText("Your changes are not saved.")).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByRole("textbox", { name: "Story text" })).toContainText(
    "Half a thought",
  );
  await page.getByRole("link", { name: "People" }).click();
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL(/\/editor\/people$/);
  await page.context().close();
});

test("an invitation link signs one person in, once, and removing them ends it", async ({
  browser,
  baseURL,
}) => {
  const page = await signedIn(browser, baseURL);
  await page.goto("/editor/people");
  await page.getByLabel("Invite someone").fill("Mina");
  await page.getByRole("button", { name: "Make a link" }).click();
  const link = await page.getByLabel("Link for Mina").inputValue();

  // A chat app previewing the link does not use it up.
  await page.request.get(link);
  const context = await browser.newContext({ baseURL });
  const mina = await context.newPage();
  await mina.goto(link);
  await mina.getByRole("button", { name: "Sign in" }).click();
  await expect(mina).toHaveURL(/\/editor\/stories$/);
  await expect(mina.getByText("Mina", { exact: true })).toBeVisible();
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  const other = await browser.newContext({ baseURL });
  const late = await other.newPage();
  await late.goto(link);
  await late.getByRole("button", { name: "Sign in" }).click();
  await expect(late.getByText("This link has been used")).toBeVisible();
  await late.goto("/editor");
  await expect(late).toHaveURL(/sign-in$/);

  page.on("dialog", (dialog) => void dialog.accept());
  await page.reload();
  await page
    .getByRole("listitem")
    .filter({ hasText: "added by Sample Editor" })
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
  await mina.goto("/editor/stories");
  await expect(mina).toHaveURL(/sign-in$/);
  for (const item of [context, other, page.context()]) await item.close();
});

test("a KakaoTalk browser is told to open the link elsewhere", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    userAgent: "Mozilla/5.0 (iPhone) KAKAOTALK 11.0",
  });
  const page = await context.newPage();
  await page.goto(`/editor/sign-in#${"a".repeat(43)}`);
  await expect(
    page.getByRole("link", { name: "Open in my browser" }),
  ).toHaveAttribute(
    "href",
    /^kakaotalk:\/\/web\/openExternal\?url=http.*%23a{43}$/,
  );
  await context.close();
});

test("an editor adds a PDF story, an edition and a poll that stays closed", async ({
  browser,
  baseURL,
  request,
}) => {
  const page = await signedIn(browser, baseURL);
  await page.goto("/editor/stories/new");
  await fillStory(page, "Only a PDF");
  await addCover(page);
  await page
    .getByLabel("PDF (optional)")
    .setInputFiles("test/fixtures/media/pdf-story.pdf");
  await expect(page.getByRole("link", { name: "pdf-story.pdf" })).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/only-a-pdf$/);
  await page.goto("/articles/only-a-pdf");
  const address = await page
    .getByRole("link", { name: "Download PDF" })
    .getAttribute("href");
  const pdf = await request.get(address!, { headers: { Range: "bytes=0-4" } });
  expect(pdf.status()).toBe(206);
  expect((await pdf.body()).toString()).toBe("%PDF-");

  await page.goto("/editor/editions/new");
  await page.getByLabel("Edition number").fill("72");
  await page.getByLabel("Title").fill("New Leaves");
  await page.getByLabel("Season or month").fill("March 2027");
  await page
    .getByLabel("Edition PDF")
    .setInputFiles("test/fixtures/media/pdf-story.pdf");
  await expect(page.getByRole("link", { name: "pdf-story.pdf" })).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(
    page.getByText("already in the permanent archive."),
  ).toBeVisible();
  await page.getByLabel("Edition number").fill("73");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/edition-73$/);
  await page.goto("/editions/edition-73");
  await expect(page.getByRole("heading", { name: "New Leaves" })).toBeVisible();

  await page.goto("/editor/polls/new");
  await page.getByLabel("Question").fill("Best season?");
  await page.getByLabel("Choice 1").fill("Spring");
  await page.getByLabel("Choice 2").fill("Winter");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/best-season$/);
  await page.goto("/");
  const poll = page.locator("#poll-best-season");
  await poll.getByRole("radio", { name: "Spring" }).check();
  await poll.getByRole("button", { name: "Vote" }).click();
  await expect(poll.locator(".poll-results")).toBeVisible();
  await page.goto("/editor/polls/best-season");
  await expect(page.getByText("People have voted.")).toBeVisible();
  await page.getByLabel("Close this poll now.").check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("A closed poll never reopens.")).toBeVisible();
  // Not even by leaving the closed mark out.
  await page.request.post("/editor/polls/best-season", {
    headers: { Origin: baseURL! },
    form: {
      ...{ version: "2", question: "Best season?", date: "2027-01-01" },
      ...{ option: "Spring", draft: "true" },
    },
  });
  await page.reload();
  await expect(page.getByText("A closed poll never reopens.")).toBeVisible();
  await page.context().close();
});

test("the editor fits a phone", async ({ browser, baseURL }) => {
  const page = await signedIn(browser, baseURL);
  await page.setViewportSize({ width: 360, height: 780 });
  for (const path of [
    "/editor/stories",
    "/editor/stories/between-pages",
    "/editor/polls/study-spot",
    "/editor/editions/new",
    "/editor/people",
    "/editor/history",
    "/editor/sign-in",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The text editor arrives after the page; other pages have none to wait for.
    await expect(page.locator("[aria-busy]")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBe(360);
    // Phones clip what is too wide instead of scrolling, so look at the parts too.
    const widest = await page
      .locator("h1, input:visible, select, textarea, .story-text, .editor nav")
      .evaluateAll((parts) =>
        Math.max(...parts.map((part) => part.getBoundingClientRect().right)),
      );
    expect(widest, path).toBeLessThanOrEqual(360);
  }
  await page.context().close();
});

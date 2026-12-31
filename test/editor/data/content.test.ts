import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { D1Database } from "@cloudflare/workers-types";
import {
  deleteItem,
  newId,
  readHistory,
  readItem,
  readVersion,
  saveItem,
} from "../../../app/features/editor/data/content.server";
import {
  readContent,
  readContentItem,
} from "../../../app/shared/content.server";
import { startCloudflare } from "../../cloudflare";

const now = Date.parse("2027-01-02T00:00:00Z");
let cloudflare: Awaited<ReturnType<typeof startCloudflare>>;
let db: D1Database;
beforeAll(async () => {
  cloudflare = await startCloudflare();
  db = cloudflare.db;
});
beforeEach(() =>
  db.batch([
    db.prepare("DELETE FROM content"),
    db.prepare("DELETE FROM history"),
  ]),
);
afterAll(() => cloudflare.stop());

const save = (
  id: string,
  title: string,
  version = 0,
  editor = "Mina",
  kind: "stories" | "polls" = "stories",
) =>
  saveItem(db, {
    kind,
    id,
    fields: { title, body: `<p>${title}</p>` },
    version,
    editor,
    now,
  });

describe("saving", () => {
  it("creates an item and then replaces it", async () => {
    expect(await save("first", "One")).toEqual({ status: "saved" });
    expect(await save("first", "Two", 1, "Jun")).toEqual({ status: "saved" });
    expect(await readItem(db, "stories", "first")).toEqual({
      id: "first",
      fields: { title: "Two", body: "<p>Two</p>" },
      version: 2,
      updatedAt: now,
      updatedBy: "Jun",
    });
  });

  it("does not overwrite a save the editor has not seen", async () => {
    await save("first", "One");
    await save("first", "Two", 1, "Jun");
    expect(await save("first", "Mine", 1)).toEqual({
      status: "conflict",
      by: "Jun",
      at: now,
      version: 2,
    });
    expect((await readItem(db, "stories", "first"))?.fields.title).toBe("Two");
    expect(await readHistory(db)).toHaveLength(2);
  });

  it("never lets a new item replace one with the same address", async () => {
    await save("first", "One");
    expect((await save("first", "Another")).status).toBe("conflict");
  });

  it("keeps the kinds apart", async () => {
    await save("same", "A story");
    await save("same", "A poll", 0, "Mina", "polls");
    expect(await readContent(db, "stories")).toHaveLength(1);
    expect((await readItem(db, "polls", "same"))?.fields.title).toBe("A poll");
  });
});

describe("history", () => {
  it("records who did what, newest first, and keeps every version", async () => {
    await save("first", "One");
    await save("first", "Two", 1, "Jun");
    await deleteItem(db, "stories", "first", "Mina", now);
    const history = await readHistory(db);
    expect(
      history.map(({ action, editor, title }) => [action, editor, title]),
    ).toEqual([
      ["deleted", "Mina", "Two"],
      ["edited", "Jun", "Two"],
      ["created", "Mina", "One"],
    ]);
    expect(await readContentItem(db, "stories", "first")).toBeNull();
    expect(
      await readVersion(db, "stories", "first", history[2].id),
    ).toMatchObject({ title: "One" });
    expect(await readVersion(db, "polls", "first", history[2].id)).toBeNull();
  });

  it("brings a deleted item back at its old address", async () => {
    await save("first", "One");
    await deleteItem(db, "stories", "first", "Mina", now);
    expect(await save("first", "One")).toEqual({ status: "saved" });
    expect(await readContentItem(db, "stories", "first")).not.toBeNull();
  });

  it("logs nothing for deleting what is already gone", async () => {
    await deleteItem(db, "stories", "missing", "Mina", now);
    expect(await readHistory(db)).toEqual([]);
  });
});

describe("addresses for new items", () => {
  it("come from the title, in English or Korean", async () => {
    expect(await newId(db, "stories", "Humans of the Scene: Act 2!")).toBe(
      "humans-of-the-scene-act-2",
    );
    expect(await newId(db, "stories", "축제, 그 뒤편")).toBe("축제-그-뒤편");
    expect(await newId(db, "stories", "?!")).toBe("story");
    expect(
      (await newId(db, "stories", "word ".repeat(60))).length,
    ).toBeLessThan(81);
  });

  it("are not reused, even after a deletion, so old votes and links stay apart", async () => {
    await save("club-fair", "Club fair", 0, "Mina", "polls");
    expect(await newId(db, "polls", "Club fair")).toBe("club-fair-2");
    await deleteItem(db, "polls", "club-fair", "Mina", now);
    expect(await newId(db, "polls", "Club fair")).toBe("club-fair-2");
    expect(await newId(db, "stories", "Club fair")).toBe("club-fair");
  });

  it("leave the editor's own address for new items alone", async () => {
    expect(await newId(db, "stories", "New")).toBe("new-2");
  });
});

it("lists stories without their text, which only the story page needs", async () => {
  await save("first", "One");
  expect(await readContent(db, "stories")).toEqual([
    { id: "first", fields: { title: "One" } },
  ]);
});

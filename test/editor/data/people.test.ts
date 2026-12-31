import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { D1Database } from "@cloudflare/workers-types";
import {
  acceptInvitation,
  cancelInvitation,
  createInvitation,
  listPeople,
  readEditor,
  removeEditor,
  signOut,
} from "../../../app/features/editor/data/people.server";
import { startCloudflare } from "../../cloudflare";

const now = Date.parse("2027-01-02T00:00:00Z");
const day = 86_400_000;

let cloudflare: Awaited<ReturnType<typeof startCloudflare>>;
let db: D1Database;
beforeAll(async () => {
  cloudflare = await startCloudflare();
  db = cloudflare.db;
});
beforeEach(async () => {
  for (const table of ["editor_sessions", "invitations", "editors", "history"])
    await db.prepare(`DELETE FROM ${table}`).run();
});
afterAll(() => cloudflare.stop());

const invite = (name: string, by = "Setup") =>
  createInvitation(db, { name, by, now });
async function join(name: string) {
  const joined = await acceptInvitation(db, await invite(name), now);
  return joined!;
}

describe("invitation links", () => {
  it("signs a new editor in once, and never again", async () => {
    const link = await invite("Mina");
    const joined = await acceptInvitation(db, link, now);
    expect(joined?.editor.name).toBe("Mina");
    expect(await readEditor(db, joined!.session, now)).toEqual(joined!.editor);
    expect(await acceptInvitation(db, link, now)).toBeNull();
    expect((await listPeople(db, now)).editors).toHaveLength(1);
  });

  it("lets only one of two people opening it together in", async () => {
    const link = await invite("Mina");
    const results = await Promise.all([
      acceptInvitation(db, link, now),
      acceptInvitation(db, link, now),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("stops working after seven days or when cancelled", async () => {
    const old = await invite("Mina");
    expect(await acceptInvitation(db, old, now + 7 * day)).toBeNull();
    const cancelled = await invite("Jun");
    const { invitations } = await listPeople(db, now);
    const jun = invitations.find((item) => item.name === "Jun")!;
    await cancelInvitation(db, jun.id);
    expect(await acceptInvitation(db, cancelled, now)).toBeNull();
  });

  it("refuses anything that is not a link's token", async () => {
    expect(await acceptInvitation(db, "", now)).toBeNull();
    expect(await acceptInvitation(db, "guess", now)).toBeNull();
  });

  it("keeps no usable token in the database", async () => {
    const link = await invite("Mina");
    const { session } = (await acceptInvitation(db, link, now))!;
    const stored = JSON.stringify([
      (await db.prepare("SELECT * FROM invitations").all()).results,
      (await db.prepare("SELECT * FROM editor_sessions").all()).results,
      (await db.prepare("SELECT * FROM history").all()).results,
      await listPeople(db, now),
    ]);
    expect(stored).not.toContain(link);
    expect(stored).not.toContain(session);
  });

  it("signs the same editor in on another device", async () => {
    const { editor, session } = await join("Mina");
    const link = await createInvitation(db, {
      name: editor.name,
      editorId: editor.id,
      by: "Mina",
      now,
    });
    const other = (await acceptInvitation(db, link, now))!;
    expect(other.editor).toEqual(editor);
    expect(await readEditor(db, session, now)).toEqual(editor);
    expect((await listPeople(db, now)).editors).toHaveLength(1);
  });
});

describe("signed-in editors", () => {
  it("does not know a missing or invented session", async () => {
    expect(await readEditor(db, undefined, now)).toBeNull();
    expect(await readEditor(db, "x".repeat(43), now)).toBeNull();
  });

  it("stay signed in while they visit, and are signed out after 90 days away", async () => {
    const { session } = await join("Mina");
    expect(await readEditor(db, session, now + 80 * day)).not.toBeNull();
    expect(await readEditor(db, session, now + 160 * day)).not.toBeNull();
    expect(await readEditor(db, session, now + 251 * day)).toBeNull();
  });

  it("signs out one browser only", async () => {
    const first = await join("Mina");
    const second = (await acceptInvitation(
      db,
      await createInvitation(db, {
        name: "Mina",
        editorId: first.editor.id,
        by: "Mina",
        now,
      }),
      now,
    ))!;
    await signOut(db, first.session);
    expect(await readEditor(db, first.session, now)).toBeNull();
    expect(await readEditor(db, second.session, now)).not.toBeNull();
  });

  it("removing someone ends every session and unused link of theirs at once", async () => {
    const mina = await join("Mina");
    const jun = await join("Jun");
    const link = await createInvitation(db, {
      name: "Jun",
      editorId: jun.editor.id,
      by: "Jun",
      now,
    });
    expect(await removeEditor(db, jun.editor.id, mina.editor, now)).toBe(true);
    expect(await readEditor(db, jun.session, now)).toBeNull();
    expect(await acceptInvitation(db, link, now)).toBeNull();
    expect(await readEditor(db, mina.session, now)).not.toBeNull();
  });

  it("cannot remove themselves, so someone can always invite", async () => {
    const mina = await join("Mina");
    expect(await removeEditor(db, mina.editor.id, mina.editor, now)).toBe(
      false,
    );
    expect(await readEditor(db, mina.session, now)).not.toBeNull();
  });
});

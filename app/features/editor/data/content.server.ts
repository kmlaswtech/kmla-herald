import type { D1Database } from "@cloudflare/workers-types";
import {
  readContent,
  type ContentItem,
  type ContentKind,
} from "../../../shared/content.server";
import type { Fields } from "../../../shared/fields";
import { addressFrom } from "../model/address";

export interface EditableItem extends ContentItem {
  version: number;
  updatedAt: number;
  updatedBy: string;
}

export async function readItem(
  db: D1Database,
  kind: ContentKind,
  id: string,
): Promise<EditableItem | null> {
  const row = await db
    .prepare(
      `SELECT data, version, updated_at AS updatedAt, updated_by AS updatedBy
       FROM content WHERE kind = ? AND id = ?`,
    )
    .bind(kind, id)
    .first<{
      data: string;
      version: number;
      updatedAt: number;
      updatedBy: string;
    }>();
  if (!row) return null;
  const { data, ...item } = row;
  return { id, fields: JSON.parse(data) as Fields, ...item };
}

/** A kind's items for the editor's list, drafts first, then newest first. */
export async function listItems(db: D1Database, kind: ContentKind) {
  const text = (value: unknown) =>
    typeof value === "string" || typeof value === "number" ? String(value) : "";
  return (await readContent(db, kind))
    .map(({ id, fields }) => ({
      id,
      title: titleOf(fields),
      detail:
        kind === "editions"
          ? `Edition ${text(fields.number)} · ${text(fields.season)}`
          : [text(fields.category), text(fields.date)]
              .filter(Boolean)
              .join(" · "),
      draft: fields.draft === true,
      order:
        kind === "editions"
          ? text(fields.number).padStart(6, "0")
          : text(fields.date),
    }))
    .sort(
      (a, b) =>
        Number(b.draft) - Number(a.draft) ||
        b.order.localeCompare(a.order) ||
        a.title.localeCompare(b.title),
    );
}

export type SaveResult =
  | { status: "saved" }
  | { status: "conflict"; by: string; at: number; version: number };

/**
 * Stores an item and its history entry together. `version` is the one the editor opened, 0 for
 * an item that does not exist yet; if someone saved since, nothing changes.
 */
export async function saveItem(
  db: D1Database,
  {
    kind,
    id,
    fields,
    version,
    editor,
    now,
  }: {
    kind: ContentKind;
    id: string;
    fields: Fields;
    version: number;
    editor: string;
    now: number;
  },
): Promise<SaveResult> {
  const data = JSON.stringify(fields);
  const [saved] = await db.batch([
    db
      .prepare(
        `INSERT INTO content (kind, id, data, updated_at, updated_by)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (kind, id) DO UPDATE SET
           data = excluded.data, version = content.version + 1,
           updated_at = excluded.updated_at, updated_by = excluded.updated_by
         WHERE content.version = ?6`,
      )
      .bind(kind, id, data, now, editor, version),
    // changes() is 0 when the save above was refused.
    db
      .prepare(
        `INSERT INTO history (kind, item_id, action, title, data, editor, at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE changes() > 0`,
      )
      .bind(
        kind,
        id,
        version ? "edited" : "created",
        titleOf(fields),
        data,
        editor,
        now,
      ),
  ]);
  if (saved.meta.changes > 0) return { status: "saved" };
  const current = await readItem(db, kind, id);
  return {
    status: "conflict",
    by: current?.updatedBy ?? "Someone",
    at: current?.updatedAt ?? now,
    version: current?.version ?? 0,
  };
}

/** The history keeps the deleted fields, so an editor can bring the item back. */
export async function deleteItem(
  db: D1Database,
  kind: ContentKind,
  id: string,
  editor: string,
  now: number,
) {
  const item = await readItem(db, kind, id);
  if (!item) return;
  await db.batch([
    db
      .prepare(
        `INSERT INTO history (kind, item_id, action, title, data, editor, at)
         SELECT kind, id, 'deleted', ?3, data, ?4, ?5
         FROM content WHERE kind = ?1 AND id = ?2`,
      )
      .bind(kind, id, titleOf(item.fields), editor, now),
    db.prepare("DELETE FROM content WHERE kind = ? AND id = ?").bind(kind, id),
  ]);
}

function titleOf(fields: Fields) {
  const title = fields.title ?? fields.question;
  return typeof title === "string" ? title : "Untitled";
}

export interface HistoryEntry {
  id: number;
  kind: ContentKind | "people";
  itemId: string;
  action: string;
  title: string;
  editor: string;
  at: number;
}

/** The latest changes, newest first. */
export async function readHistory(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT id, kind, item_id AS itemId, action, title, editor, at
       FROM history ORDER BY id DESC LIMIT 200`,
    )
    .all<HistoryEntry>();
  return results;
}

/** The fields one history entry saved. */
export async function readVersion(
  db: D1Database,
  kind: ContentKind,
  id: string,
  historyId: number,
) {
  const data = await db
    .prepare(
      "SELECT data FROM history WHERE id = ? AND kind = ? AND item_id = ?",
    )
    .bind(historyId, kind, id)
    .first<string | null>("data");
  return data ? (JSON.parse(data) as Fields) : null;
}

/** The fields an item last had, even if it has been deleted. */
export async function readLastFields(
  db: D1Database,
  kind: ContentKind,
  id: string,
) {
  const data = await db
    .prepare(
      `SELECT data FROM history
       WHERE kind = ? AND item_id = ? AND data IS NOT NULL ORDER BY id DESC LIMIT 1`,
    )
    .bind(kind, id)
    .first<string>("data");
  return data ? (JSON.parse(data) as Fields) : null;
}

/** An address no item of this kind has ever had, so old links and votes cannot land on it. */
export async function newId(db: D1Database, kind: ContentKind, title: string) {
  const base = addressFrom(title) || (kind === "polls" ? "poll" : "story");
  const { results } = await db
    .prepare(
      `SELECT id FROM content WHERE kind = ?1 AND id >= ?2 AND id < ?3
       UNION SELECT item_id FROM history WHERE kind = ?1 AND item_id >= ?2 AND item_id < ?3`,
    )
    .bind(kind, base, `${base}\u{10FFFF}`)
    .all<{ id: string }>();
  // `/editor/stories/new` is the page for a new item.
  const taken = new Set(["new", ...results.map((row) => row.id)]);
  let id = base;
  for (let count = 2; taken.has(id); count++) id = `${base}-${count}`;
  return id;
}

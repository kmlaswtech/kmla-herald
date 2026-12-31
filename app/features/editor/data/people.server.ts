import type { D1Database } from "@cloudflare/workers-types";
import {
  createSessionToken,
  hashSessionToken,
} from "../../../shared/request.server";

export interface Editor {
  id: number;
  name: string;
}

const day = 86_400_000;
const invitationLasts = 7 * day;
/** Editors who stay away this long sign in again with a new link. */
const sessionLasts = 90 * day;

function log(
  db: D1Database,
  action: string,
  name: string,
  by: string,
  now: number,
) {
  return db
    .prepare(
      `INSERT INTO history (kind, item_id, action, title, editor, at)
       VALUES ('people', '', ?, ?, ?, ?)`,
    )
    .bind(action, name, by, now);
}

/**
 * The token for a one-time link. With `editorId` it signs that editor in on another device;
 * otherwise it adds a new editor. The database keeps only its hash.
 */
export async function createInvitation(
  db: D1Database,
  {
    name,
    editorId,
    by,
    now,
  }: { name: string; editorId?: number; by: string; now: number },
) {
  const { token, hash } = createSessionToken();
  await db.batch([
    db.prepare("DELETE FROM invitations WHERE expires_at <= ?").bind(now),
    db
      .prepare(
        `INSERT INTO invitations (token_hash, name, editor_id, created_by, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(hash, name, editorId ?? null, by, now + invitationLasts),
    log(db, editorId ? "made a sign-in link for" : "invited", name, by, now),
  ]);
  return token;
}

/** Uses up a link and signs its editor in. Returns null if it is used, expired or cancelled. */
export async function acceptInvitation(
  db: D1Database,
  token: string,
  now: number,
): Promise<{ editor: Editor; session: string } | null> {
  const hash = hashSessionToken(token);
  if (!hash) return null;
  // Deleting is what claims the link, so two people cannot both use it.
  const invitation = await db
    .prepare(
      `DELETE FROM invitations WHERE token_hash = ? AND expires_at > ?
       RETURNING name, editor_id AS editorId, created_by AS createdBy`,
    )
    .bind(hash, now)
    .first<{ name: string; editorId: number | null; createdBy: string }>();
  if (!invitation) return null;
  const { name, createdBy } = invitation;
  let id = invitation.editorId;
  if (id === null) {
    const [added] = await db.batch<{ id: number }>([
      db
        .prepare(
          "INSERT INTO editors (name, added_by, added_at) VALUES (?, ?, ?) RETURNING id",
        )
        .bind(name, createdBy, now),
      log(db, "joined", name, name, now),
    ]);
    id = added.results[0].id;
  }
  const session = createSessionToken();
  await db
    .prepare(
      "INSERT INTO editor_sessions (token_hash, editor_id, seen_at) VALUES (?, ?, ?)",
    )
    .bind(session.hash, id, now)
    .run();
  return { editor: { id, name }, session: session.token };
}

/** The editor signed in with this session token, if any. */
export async function readEditor(
  db: D1Database,
  token: string | undefined,
  now: number,
): Promise<Editor | null> {
  const hash = hashSessionToken(token);
  if (!hash) return null;
  const row = await db
    .prepare(
      `SELECT editors.id, editors.name, seen_at AS seenAt
       FROM editor_sessions JOIN editors ON editors.id = editor_id
       WHERE token_hash = ? AND seen_at > ?`,
    )
    .bind(hash, now - sessionLasts)
    .first<Editor & { seenAt: number }>();
  if (!row) return null;
  // Once a day is enough to know who is still around.
  if (now - row.seenAt > day) {
    await db
      .prepare("UPDATE editor_sessions SET seen_at = ? WHERE token_hash = ?")
      .bind(now, hash)
      .run();
  }
  return { id: row.id, name: row.name };
}

export async function signOut(db: D1Database, token: string | undefined) {
  await db
    .prepare("DELETE FROM editor_sessions WHERE token_hash = ?")
    .bind(hashSessionToken(token) ?? "")
    .run();
}

export async function listPeople(db: D1Database, now: number) {
  const [editors, invitations] = await db.batch([
    db
      .prepare(
        `SELECT editors.id, name, added_by AS addedBy, added_at AS addedAt,
           MAX(CASE WHEN seen_at > ? THEN seen_at END) AS seenAt
         FROM editors LEFT JOIN editor_sessions ON editor_id = editors.id
         GROUP BY editors.id ORDER BY name`,
      )
      .bind(now - sessionLasts),
    db
      .prepare(
        `SELECT substr(token_hash, 1, 16) AS id, name, editor_id AS editorId,
           created_by AS createdBy, expires_at AS expiresAt
         FROM invitations WHERE expires_at > ? ORDER BY expires_at DESC`,
      )
      .bind(now),
  ]);
  return {
    editors: editors.results as (Editor & {
      addedBy: string;
      addedAt: number;
      seenAt: number | null;
    })[],
    invitations: invitations.results as {
      /** Names the link without revealing anything that could open it. */
      id: string;
      name: string;
      editorId: number | null;
      createdBy: string;
      expiresAt: number;
    }[],
  };
}

export async function cancelInvitation(db: D1Database, id: string) {
  await db
    .prepare("DELETE FROM invitations WHERE substr(token_hash, 1, 16) = ?")
    .bind(id)
    .run();
}

/** Ends the editor's access on every device. Editors cannot remove themselves. */
export async function removeEditor(
  db: D1Database,
  id: number,
  by: Editor,
  now: number,
) {
  if (id === by.id) return false;
  const editor = await db
    .prepare("SELECT name FROM editors WHERE id = ?")
    .bind(id)
    .first<{ name: string }>();
  if (!editor) return false;
  await db.batch([
    db.prepare("DELETE FROM editors WHERE id = ?").bind(id),
    log(db, "removed", editor.name, by.name, now),
  ]);
  return true;
}

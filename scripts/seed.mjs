// Local only: replaces everything in local D1 with the sample newspaper in `folder`, copies its
// pictures to local R2 and signs a sample editor in. Browser tests use the same fixed session.
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const sampleSession = "sample-editor-".padEnd(43, "0");

export async function seed(env, folder) {
  const content = JSON.parse(
    await readFile(join(folder, "content.json"), "utf8"),
  );
  const now = Date.now();
  const tables = [
    ...["votes", "vote_totals", "content", "history"],
    ...["editor_sessions", "invitations", "editors"],
  ];
  await env.DB.batch([
    ...tables.map((table) => env.DB.prepare(`DELETE FROM ${table}`)),
    ...Object.entries(content).flatMap(([kind, items]) =>
      Object.entries(items).map(([id, fields]) =>
        env.DB.prepare(
          "INSERT INTO content (kind, id, data, updated_at, updated_by) VALUES (?, ?, ?, ?, 'Sample')",
        ).bind(kind, id, JSON.stringify(fields), now),
      ),
    ),
    env.DB.prepare(
      "INSERT INTO editors (id, name, added_by, added_at) VALUES (1, 'Sample Editor', 'Setup', ?)",
    ).bind(now),
    env.DB.prepare(
      "INSERT INTO editor_sessions (token_hash, editor_id, seen_at) VALUES (?, 1, ?)",
    ).bind(createHash("sha256").update(sampleSession).digest("hex"), now),
  ]);
  for (const name of await readdir(join(folder, "media"))) {
    await env.FILES.put(
      `media/${name}`,
      await readFile(join(folder, "media", name)),
    );
  }
}

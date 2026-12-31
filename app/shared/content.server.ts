import type { D1Database } from "@cloudflare/workers-types";
import type { Fields } from "./fields";

export type ContentKind = "stories" | "editions" | "polls";

export interface ContentItem {
  /** The item's URL id. */
  id: string;
  fields: Fields;
}

/** Every item of a kind, drafts included. A story's text is left out: only its page needs it. */
export async function readContent(
  db: D1Database,
  kind: ContentKind,
): Promise<ContentItem[]> {
  const { results } = await db
    .prepare(
      "SELECT id, json_remove(data, '$.body') AS data FROM content WHERE kind = ?",
    )
    .bind(kind)
    .all<{ id: string; data: string }>();
  return results.map(({ id, data }) => ({
    id,
    fields: JSON.parse(data) as Fields,
  }));
}

export async function readContentItem(
  db: D1Database,
  kind: ContentKind,
  id: string,
): Promise<ContentItem | null> {
  const data = await db
    .prepare("SELECT data FROM content WHERE kind = ? AND id = ?")
    .bind(kind, id)
    .first<string>("data");
  return data === null ? null : { id, fields: JSON.parse(data) as Fields };
}

/**
 * Parses each item, logging and skipping any that do not validate, so one bad row cannot take
 * the whole newspaper down. `null` results (drafts) are dropped too.
 */
export function parseEach<T>(
  items: ContentItem[],
  parseItem: (item: ContentItem) => T | null,
): T[] {
  return items.flatMap((item) => {
    try {
      const parsed = parseItem(item);
      return parsed === null ? [] : [parsed];
    } catch (error) {
      console.error(
        `Skipping ${item.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  });
}

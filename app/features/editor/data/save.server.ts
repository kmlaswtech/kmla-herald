import { env } from "cloudflare:workers";
import type { ContentKind } from "../../../shared/content.server";
import { formText } from "../../../shared/request.server";
import { cleanStoryHtml } from "../../publication/data/story-body.server";
import { checkItem, keepClosed, readForm } from "../model/forms";
import { newId, readLastFields, saveItem } from "./content.server";
import type { Editor } from "./people.server";

/** What a save tells the form. `id` is the item's address, new or not. */
export type SaveOutcome =
  | { status: "saved"; id: string; version: number }
  | { status: "conflict"; by: string; at: number; version: number }
  | { status: "invalid"; message: string };

/** Checks and stores a submitted form. `openedId` is null for an item that is being created. */
export async function saveForm(
  kind: ContentKind,
  openedId: string | null,
  form: FormData,
  editor: Editor,
): Promise<SaveOutcome> {
  const now = Date.now();
  const version = Number(formText(form, "version")) || 0;
  let fields = readForm(kind, form);
  if (typeof fields.body === "string") {
    fields = { ...fields, body: cleanStoryHtml(fields.body) };
  }
  let id = openedId;
  if (id && kind === "polls") {
    fields = keepClosed(await readLastFields(env.DB, kind, id), fields, now);
  }
  if (id && kind === "editions") {
    // The number is the address, so it stays what it was.
    fields = { ...fields, number: Number(id.replace("edition-", "")) };
  }
  id ??=
    kind === "editions"
      ? `edition-${String(fields.number)}`
      : await newId(env.DB, kind, String(fields.title ?? fields.question));
  const message = checkItem(kind, id, fields);
  if (message) return { status: "invalid", message };

  const result = await saveItem(env.DB, {
    kind,
    id,
    fields,
    version,
    editor: editor.name,
    now,
  });
  if (result.status === "saved")
    return { status: "saved", id, version: version + 1 };
  if (openedId === null) {
    return {
      status: "invalid",
      message:
        kind === "editions"
          ? `Edition ${String(fields.number)} already exists. Edit it from the list instead.`
          : "Someone just took this address. Save again.",
    };
  }
  return result;
}

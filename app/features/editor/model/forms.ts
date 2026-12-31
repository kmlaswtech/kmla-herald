import type { ContentKind } from "../../../shared/content.server";
import type { Fields } from "../../../shared/fields";
import { isPollOpen, parsePoll } from "../../polls/model/poll";
import { archiveEditions } from "../../publication/content/editions";
import {
  hasContent,
  parseArticle,
  parseEdition,
} from "../../publication/model/content";

/** What each form must hold before its item appears on the site, in the form's own words. */
const needed: Record<ContentKind, [name: string, label: string][]> = {
  stories: [
    ["category", "section"],
    ["deck", "summary"],
    ["date", "publication date"],
    ["image", "cover photo"],
  ],
  editions: [
    ["number", "edition number"],
    ["season", "season or month"],
    ["pdf", "edition PDF"],
  ],
  polls: [["date", "posting date"]],
};

/** A submitted form as the fields to store; blank ones are left out. */
export function readForm(kind: ContentKind, form: FormData): Fields {
  const text = (name: string) => {
    const value = form.get(name);
    return (typeof value === "string" && value.trim()) || undefined;
  };
  const number = (name: string) => {
    const value = text(name);
    return value === undefined ? undefined : Number(value);
  };
  const draft = text("draft") === "true";
  let fields: Fields;
  if (kind === "stories") {
    const body = text("body")?.replace(/(?:<p><\/p>\s*)+$/, "");
    fields = {
      title: text("title"),
      category: text("category"),
      deck: text("deck"),
      date: text("date"),
      image: text("image"),
      credit: text("credit"),
      pdf: text("pdf"),
      body: body && hasContent(body) ? body : undefined,
      draft,
    };
  } else if (kind === "editions") {
    fields = {
      number: number("number"),
      title: text("title"),
      season: text("season"),
      cover: text("cover"),
      pdf: text("pdf"),
      pages: number("pages"),
    };
  } else {
    fields = {
      question: text("question"),
      date: text("date"),
      options: form
        .getAll("option")
        .flatMap((option) =>
          typeof option === "string" && option.trim() ? [option.trim()] : [],
        ),
      // The browser's date and time field writes a T between them.
      closes_at: text("closes_at")?.replace("T", " "),
      closed: text("closed") === "true",
      draft,
    };
  }
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  );
}

/** Why an item cannot be saved, or null. Drafts only need a name. */
export function checkItem(kind: ContentKind, id: string, fields: Fields) {
  if (kind === "polls" ? !fields.question : !fields.title) {
    return {
      stories: "Add a headline first.",
      editions: "Add a title first.",
      polls: "Add a question first.",
    }[kind];
  }
  for (const name of ["image", "cover", "pdf"]) {
    const address = fields[name];
    if (typeof address === "string" && !/^\/(?:media|herald)\/./.test(address))
      return "Upload the file again.";
  }
  if (fields.draft === true) return null;

  const missing = needed[kind]
    .filter(([name]) => fields[name] === undefined)
    .map(([, label]) => label);
  if (kind === "stories" && !fields.body && !fields.pdf)
    missing.push("story text or a PDF");
  if (missing.length) return `Before publishing, add: ${missing.join(", ")}.`;

  try {
    if (kind === "stories") parseArticle(id, fields);
    else if (kind === "polls") parsePoll(id, fields);
    else {
      const edition = parseEdition(fields);
      if (archiveEditions.some((archived) => archived.id === edition.id))
        return `Edition ${String(fields.number)} is already in the permanent archive.`;
    }
  } catch (error) {
    return `Please check the form: ${(error as Error).message}.`;
  }
  return null;
}

/** A poll that has closed stays closed, whatever is saved over it. */
export function keepClosed(previous: Fields | null, next: Fields, now: number) {
  if (!previous || next.closed === true) return next;
  let ended = previous.closed === true;
  if (!ended && previous.draft !== true) {
    try {
      const poll = parsePoll("poll", previous);
      ended = !!poll && !isPollOpen(poll, now);
    } catch {
      // Never shown, so it never closed.
    }
  }
  return ended ? { ...next, closed: true } : next;
}

import type { ContentKind } from "../../../shared/content.server";

/** The order editors see them in. */
export const contentKinds = [
  "stories",
  "polls",
  "editions",
] as const satisfies ContentKind[];

export function readKind(value: string): ContentKind {
  const kind = contentKinds.find((item) => item === value);
  if (!kind) throw new Response("Page not found", { status: 404 });
  return kind;
}

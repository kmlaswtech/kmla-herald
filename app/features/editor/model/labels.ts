import type { ContentKind } from "../../../shared/content.server";

export const kindLabels: Record<ContentKind, { one: string; many: string }> = {
  stories: { one: "story", many: "Stories" },
  editions: { one: "edition", many: "Editions" },
  polls: { one: "poll", many: "Polls" },
};

const koreaTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});

/** A stored moment in Korea time. */
export const formatMoment = (at: number) => koreaTime.format(new Date(at));

import { env } from "cloudflare:workers";
import {
  parseEach,
  readContent,
  readContentItem,
} from "../../../shared/content.server";
import { arrangePolls, parsePoll, pollView } from "../model/poll";
import { readVoter } from "./voter.server";
import { readTallies } from "./votes.server";

/** Every published poll as this browser may see it, arranged for the sidebar. */
export async function getPolls(request: Request) {
  const [items, tallies] = await Promise.all([
    readContent(env.DB, "polls"),
    readTallies(env.DB, readVoter(request)),
  ]);
  const now = Date.now();
  return arrangePolls(
    parseEach(items, ({ id, fields }) => parsePoll(id, fields)).map((poll) =>
      pollView(poll, tallies[poll.id] ?? { counts: {} }, now),
    ),
  );
}

export async function getPoll(id: string) {
  const item = await readContentItem(env.DB, "polls", id);
  return item
    ? parseEach([item], ({ fields }) => parsePoll(id, fields)).at(0)
    : undefined;
}

import { env } from "cloudflare:workers";
import { parseEach, readCollection } from "../../../shared/content.server";
import { arrangePolls, parsePoll, pollView } from "../model/poll";
import { readVoter } from "./voter.server";
import { readTallies } from "./votes.server";

export const publishedPolls = parseEach(readCollection("polls"), (entry) =>
  parsePoll(entry.stem, entry.text),
);

/** Every published poll as this browser may see it, arranged for the sidebar. */
export async function getPolls(request: Request) {
  const tallies = await readTallies(env.VOTES, readVoter(request));
  const now = Date.now();
  return arrangePolls(
    publishedPolls.map((poll) =>
      pollView(poll, tallies[poll.id] ?? { counts: {} }, now),
    ),
  );
}

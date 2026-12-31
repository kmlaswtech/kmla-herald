import type { D1Database } from "@cloudflare/workers-types";
import { isPollOpen, type Poll, type Tally } from "../model/poll";

interface TotalRow {
  poll_id: string;
  option: string;
  votes: number;
}

/** poll id → totals and this voter's own choice. Polls without votes are absent. */
export async function readTallies(db: D1Database, voter: string | null) {
  const [totals, own] = await db.batch<TotalRow>([
    db.prepare("SELECT poll_id, option, votes FROM vote_totals"),
    db
      .prepare("SELECT poll_id, option FROM votes WHERE voter = ?")
      .bind(voter ?? ""),
  ]);
  const tallies: Record<string, Tally> = {};
  for (const row of totals.results) {
    (tallies[row.poll_id] ??= { counts: {} }).counts[row.option] = row.votes;
  }
  for (const row of own.results) {
    (tallies[row.poll_id] ??= { counts: {} }).choice = row.option;
  }
  return tallies;
}

export async function hasVotes(db: D1Database, pollId: string) {
  const row = await db
    .prepare("SELECT 1 FROM vote_totals WHERE poll_id = ? AND votes > 0")
    .bind(pollId)
    .first();
  return row !== null;
}

export type VoteResult = "ok" | "closed" | "invalid";

/** One choice per voter per poll; a voter may change it until the poll closes. */
export async function castVote(
  db: D1Database,
  poll: Poll,
  voter: string,
  option: string,
  now: number,
): Promise<VoteResult> {
  if (!isPollOpen(poll, now)) return "closed";
  if (!poll.options.includes(option)) return "invalid";
  // A batch is one transaction: take back the earlier choice, store the new one, count it.
  await db.batch([
    db
      .prepare(
        `UPDATE vote_totals SET votes = votes - 1
         WHERE poll_id = ?1
           AND option = (SELECT option FROM votes WHERE voter = ?2 AND poll_id = ?1)`,
      )
      .bind(poll.id, voter),
    db
      .prepare(
        `INSERT INTO votes (voter, poll_id, option) VALUES (?, ?, ?)
         ON CONFLICT (voter, poll_id) DO UPDATE SET option = excluded.option`,
      )
      .bind(voter, poll.id, option),
    db
      .prepare(
        `INSERT INTO vote_totals (poll_id, option, votes) VALUES (?, ?, 1)
         ON CONFLICT (poll_id, option) DO UPDATE SET votes = votes + 1`,
      )
      .bind(poll.id, option),
  ]);
  return "ok";
}

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { D1Database } from "@cloudflare/workers-types";
import type { Poll } from "../../../app/features/polls/model/poll";
import {
  castVote,
  readTallies,
} from "../../../app/features/polls/data/votes.server";
import { startCloudflare } from "../../cloudflare";

const poll: Poll = {
  id: "club-fair",
  question: "Which booth?",
  options: ["Robotics", "Debate"],
  closesAt: "2026-12-01T09:00:00.000Z",
  closed: false,
  postedOn: "2026-11-10",
};
const now = Date.parse("2026-11-20T00:00:00Z");

let cloudflare: Awaited<ReturnType<typeof startCloudflare>>;
let db: D1Database;
beforeAll(async () => {
  cloudflare = await startCloudflare();
  db = cloudflare.votes;
});
beforeEach(() =>
  db.batch([
    db.prepare("DELETE FROM votes"),
    db.prepare("DELETE FROM vote_totals"),
  ]),
);
afterAll(() => cloudflare.stop());

describe("vote storage", () => {
  it("starts empty when nothing has been stored", async () => {
    expect(await readTallies(db, "v1")).toEqual({});
  });

  it("records one choice per voter and lets them change it while open", async () => {
    expect(await castVote(db, poll, "v1", "Robotics", now)).toBe("ok");
    expect(await castVote(db, poll, "v2", "Debate", now)).toBe("ok");
    expect(await castVote(db, poll, "v1", "Debate", now)).toBe("ok");
    expect((await readTallies(db, "v1"))["club-fair"]).toEqual({
      counts: { Robotics: 0, Debate: 2 },
      choice: "Debate",
    });
  });

  it("counts a repeated vote for the same choice once", async () => {
    await castVote(db, poll, "v1", "Robotics", now);
    await castVote(db, poll, "v1", "Robotics", now);
    expect((await readTallies(db, "v1"))["club-fair"].counts).toEqual({
      Robotics: 1,
    });
  });

  it("tells a browser only its own choice", async () => {
    await castVote(db, poll, "v1", "Robotics", now);
    const counted = { counts: { Robotics: 1 } };
    expect(await readTallies(db, "v2")).toEqual({ "club-fair": counted });
    expect(await readTallies(db, null)).toEqual({ "club-fair": counted });
  });

  it("keeps each poll's votes apart", async () => {
    await castVote(db, poll, "v1", "Robotics", now);
    await castVote(db, { ...poll, id: "study-spot" }, "v1", "Debate", now);
    expect(await readTallies(db, "v1")).toEqual({
      "club-fair": { counts: { Robotics: 1 }, choice: "Robotics" },
      "study-spot": { counts: { Debate: 1 }, choice: "Debate" },
    });
  });

  it("refuses a choice the poll does not offer", async () => {
    expect(await castVote(db, poll, "v1", "Choir", now)).toBe("invalid");
    expect(await readTallies(db, "v1")).toEqual({});
  });

  it("refuses votes after closing, without changing earlier ones", async () => {
    await castVote(db, poll, "v1", "Robotics", now);
    const late = Date.parse("2026-12-01T09:00:00Z");
    expect(await castVote(db, poll, "v1", "Debate", late)).toBe("closed");
    expect(
      await castVote(db, { ...poll, closed: true }, "v2", "Debate", now),
    ).toBe("closed");
    expect((await readTallies(db, "v1"))["club-fair"]).toEqual({
      counts: { Robotics: 1 },
      choice: "Robotics",
    });
  });

  it("does not lose or double votes cast at the same moment", async () => {
    await Promise.all(
      Array.from({ length: 50 }, (_, index) =>
        castVote(
          db,
          poll,
          `v${index % 25}`,
          index < 25 ? "Robotics" : "Debate",
          now,
        ),
      ),
    );
    const { counts } = (await readTallies(db, null))["club-fair"];
    expect(counts.Robotics + counts.Debate).toBe(25);
  });
});

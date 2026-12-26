import { readdir, readFile } from "node:fs/promises";
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { getPlatformProxy, unstable_splitSqlQuery } from "wrangler";

/** Real local D1 and R2, in memory, with the repository's migrations applied. */
export async function startCloudflare() {
  const { env, dispose } = await getPlatformProxy<{
    VOTES: D1Database;
    FILES: R2Bucket;
  }>({ configPath: "wrangler.jsonc", persist: false });
  for (const name of (await readdir("migrations")).sort()) {
    const sql = await readFile(`migrations/${name}`, "utf8");
    for (const statement of unstable_splitSqlQuery(sql)) {
      await env.VOTES.prepare(statement).run();
    }
  }
  return { votes: env.VOTES, files: env.FILES, stop: dispose };
}

/** The bindings declared in wrangler.jsonc. */
declare module "cloudflare:workers" {
  import type { D1Database, R2Bucket } from "@cloudflare/workers-types";

  export const env: { VOTES: D1Database; FILES: R2Bucket };
}

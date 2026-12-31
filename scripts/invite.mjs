// Makes a one-time editor link: `npm run invite -- "Name"` for the real site, with `--local` for
// the local one. Needed for the first editor, or if every editor has lost access. It asks
// Wrangler to sign in to Cloudflare in the browser when it has to.
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const local = args.includes("--local");
const name = args
  .filter((arg) => !arg.startsWith("--"))
  .join(" ")
  .trim();
if (!name || name.length > 60) {
  console.error('Usage: npm run invite -- "Name" [--local]');
  process.exit(1);
}

const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
const expires = Date.now() + 7 * 86_400_000;
const sql = `INSERT INTO invitations (token_hash, name, created_by, expires_at)
  VALUES ('${hash}', '${name.replaceAll("'", "''")}', 'Setup', ${expires})`;

const root = fileURLToPath(new URL("../", import.meta.url));
const { status } = spawnSync(
  process.execPath,
  [
    resolve(root, "node_modules/wrangler/bin/wrangler.js"),
    ...["d1", "execute", "DB", "--command", sql, "--yes"],
    ...(local
      ? [
          "--local",
          "--persist-to",
          process.env.HERALD_STATE_DIR || ".wrangler/state",
        ]
      : ["--remote"]),
  ],
  // Wrangler may need to ask which account to use.
  { cwd: root, stdio: "inherit" },
);
if (status !== 0) process.exit(status ?? 1);

const origin = local ? "http://127.0.0.1:5174" : "https://herald.kmla.online";
console.log(`\nLink for ${name}, good once, for seven days:\n`);
console.log(`${origin}/editor/sign-in#${token}\n`);

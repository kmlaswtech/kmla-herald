// Runs the newspaper with its local settings, staged uploads and local votes.
// Usage: node scripts/run.mjs dev|build|preview
import { spawnSync } from "node:child_process";
import { cp, readdir, readFile, rm, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getPlatformProxy } from "wrangler";
import { stageWordFiles } from "./word-files.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const command = process.argv[2];
const commands = {
  dev: ["@react-router/dev/bin.cjs", "dev"],
  build: ["@react-router/dev/bin.cjs", "build"],
  preview: ["vite/bin/vite.js", "preview"],
};
if (!Object.hasOwn(commands, command)) {
  throw new Error(`Unknown command: ${command}`);
}

function run([entry, ...args]) {
  const { status, error } = spawnSync(
    process.execPath,
    [resolve(root, "node_modules", entry), ...args],
    { cwd: root, stdio: "inherit" },
  );
  if (error) throw error;
  if (status !== 0) process.exit(status ?? 1);
}

// Local settings (see .env.example), never VITE_*. Variables already set in the environment
// win, so tests can point at fixture content.
try {
  process.loadEnvFile(resolve(root, ".env.local"));
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

// An empty value in .env.local means "use the default".
process.env.HERALD_CONTENT_DIR ||= "content";
process.env.HERALD_STATE_DIR ||= ".wrangler/state";

if (command === "dev" || command === "build") {
  // Uploads ship with the site. Restart dev after pulling new uploads; removed uploads
  // disappear on the next run.
  const media = resolve(root, process.env.HERALD_CONTENT_DIR, "media");
  const staged = resolve(root, "public/media");
  await rm(staged, { recursive: true, force: true });
  if (await stat(media).catch(() => null)) {
    await cp(media, staged, {
      recursive: true,
      // Word originals can hold comments and author names; only their text is published.
      filter: (source) => !/(?:\.gitkeep|\.docx)$/i.test(source),
    });
  }
  await stageWordFiles(
    media,
    resolve(root, ".generated/word"),
    join(staged, "word"),
  );
}

const state = process.env.HERALD_STATE_DIR;
if (command === "dev" || command === "preview") {
  run([
    "wrangler/bin/wrangler.js",
    ...["d1", "migrations", "apply", "VOTES", "--local"],
    ...["--config", "wrangler.jsonc", "--persist-to", state],
  ]);
}

if (command === "preview") {
  // Fill the local R2 bucket the way the sync workflow fills the real one.
  const { env, dispose } = await getPlatformProxy({
    configPath: resolve(root, "wrangler.jsonc"),
    persist: { path: resolve(root, state, "v3") },
  });
  for (const { file, key } of await storedFiles(resolve(root, "public"))) {
    if (!(await env.FILES.head(key))) {
      await env.FILES.put(key, await readFile(file));
    }
  }
  await dispose();
}

run([...commands[command], ...process.argv.slice(3)]);

if (command === "build") {
  for (const { file } of await storedFiles(resolve(root, "build/client"))) {
    await rm(file);
  }
}

/**
 * Files served from R2 at their site address (app/shared/stored-files.server.ts) instead of
 * being deployed: PDFs, because Cloudflare's site files cannot be read in parts, and
 * anything over its 25 MiB limit.
 */
async function storedFiles(folder) {
  const entries = await readdir(folder, {
    recursive: true,
    withFileTypes: true,
  });
  const files = [];
  for (const entry of entries.filter((item) => item.isFile())) {
    const file = join(entry.parentPath, entry.name);
    if (
      entry.name.toLowerCase().endsWith(".pdf") ||
      (await stat(file)).size > 25 * 1024 * 1024
    ) {
      files.push({ file, key: relative(folder, file).replaceAll("\\", "/") });
    }
  }
  return files;
}

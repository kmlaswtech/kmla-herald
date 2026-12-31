import type { R2Bucket } from "@cloudflare/workers-types";

const contentTypes: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function storedKey(url: string) {
  const { pathname } = new URL(url);
  if (!/^\/(?:herald|media)\/./.test(pathname)) return null;
  try {
    return decodeURIComponent(pathname.slice(1));
  } catch {
    return "";
  }
}

/** One `bytes=` range. Anything else is ignored, which HTTP allows. */
function readRange(header: string | null, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end =
    match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || end < start) return "unsatisfiable";
  return { offset: start, length: end - start + 1 };
}

/**
 * Files in R2 answer at their normal site address, so links and PDF downloads stay on one
 * origin. The bucket is only asked when the deployed site has no such file. Returns null for
 * requests that belong to the site itself.
 */
export async function serveStoredFile(request: Request, bucket: R2Bucket) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const key = storedKey(request.url);
  if (key === null) return null;
  const file = key ? await bucket.head(key) : null;
  if (!file) return new Response("File not found", { status: 404 });

  const headers = new Headers({
    "Accept-Ranges": "bytes",
    // Every upload gets an address of its own, so its file never changes.
    "Cache-Control": key.startsWith("media/")
      ? "public, max-age=31536000, immutable"
      : "public, max-age=3600",
    "Content-Type":
      contentTypes[key.split(".").at(-1)!.toLowerCase()] ??
      "application/octet-stream",
    ETag: file.httpEtag,
    "X-Content-Type-Options": "nosniff",
  });
  if (request.headers.get("If-None-Match") === file.httpEtag) {
    return new Response(null, { status: 304, headers });
  }

  const ifRange = request.headers.get("If-Range");
  const range =
    ifRange && ifRange !== file.httpEtag
      ? null
      : readRange(request.headers.get("Range"), file.size);
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${file.size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Length", String(range?.length ?? file.size));
  if (range) {
    const last = range.offset + range.length - 1;
    headers.set("Content-Range", `bytes ${range.offset}-${last}/${file.size}`);
  }
  const status = range ? 206 : 200;
  if (request.method === "HEAD") {
    return new Response(null, { status, headers });
  }
  const stored = await bucket.get(key, range ? { range } : undefined);
  if (!stored) return new Response("File not found", { status: 404 });
  return new Response(stored.body as unknown as ReadableStream, {
    status,
    headers,
  });
}

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { serveStoredFile } from "../../app/shared/stored-files.server";
import { startCloudflare } from "../cloudflare";

let cloudflare: Awaited<ReturnType<typeof startCloudflare>>;
beforeAll(async () => {
  cloudflare = await startCloudflare();
  await cloudflare.files.put("herald/editions/1st.pdf", "%PDF-0123456789");
  await cloudflare.files.put("media/학교 사진.jpg", "photo");
  await cloudflare.files.put("private/notes.txt", "secret");
});
afterAll(() => cloudflare.stop());

function get(path: string, init?: RequestInit) {
  return serveStoredFile(
    new Request(`https://herald.kmla.online${path}`, init),
    cloudflare.files,
  );
}

describe("files kept in R2", () => {
  it("serves an archived PDF at its site address", async () => {
    const response = await get("/herald/editions/1st.pdf");
    expect(response?.status).toBe(200);
    expect(response?.headers.get("Content-Type")).toBe("application/pdf");
    expect(response?.headers.get("Accept-Ranges")).toBe("bytes");
    expect(await response?.text()).toBe("%PDF-0123456789");
  });

  it.each([
    ["bytes=0-4", "bytes 0-4/15", "%PDF-"],
    ["bytes=10-", "bytes 10-14/15", "56789"],
    ["bytes=-3", "bytes 12-14/15", "789"],
    ["bytes=12-99", "bytes 12-14/15", "789"],
  ])("answers %s with just that part", async (range, header, body) => {
    const response = await get("/herald/editions/1st.pdf", {
      headers: { Range: range },
    });
    expect(response?.status).toBe(206);
    expect(response?.headers.get("Content-Range")).toBe(header);
    expect(response?.headers.get("Content-Length")).toBe(String(body.length));
    expect(await response?.text()).toBe(body);
  });

  it("refuses a range past the end", async () => {
    const response = await get("/herald/editions/1st.pdf", {
      headers: { Range: "bytes=99-" },
    });
    expect(response?.status).toBe(416);
    expect(response?.headers.get("Content-Range")).toBe("bytes */15");
  });

  it("answers an unchanged file without its body", async () => {
    const etag = (await get("/herald/editions/1st.pdf"))?.headers.get("ETag");
    const response = await get("/herald/editions/1st.pdf", {
      headers: { "If-None-Match": etag! },
    });
    expect(response?.status).toBe(304);
    expect(await response?.text()).toBe("");
  });

  it("answers HEAD with the size and no body", async () => {
    const response = await get("/herald/editions/1st.pdf", { method: "HEAD" });
    expect(response?.status).toBe(200);
    expect(response?.headers.get("Content-Length")).toBe("15");
    expect(await response?.text()).toBe("");
  });

  it("finds uploads whose names need encoding", async () => {
    const response = await get(`/media/${encodeURIComponent("학교 사진.jpg")}`);
    expect(response?.headers.get("Content-Type")).toBe("image/jpeg");
    expect(await response?.text()).toBe("photo");
  });

  it("lets browsers keep uploads for good, since their addresses are never reused", async () => {
    const upload = await get(`/media/${encodeURIComponent("학교 사진.jpg")}`);
    expect(upload?.headers.get("Cache-Control")).toContain("immutable");
    const archive = await get("/herald/editions/1st.pdf");
    expect(archive?.headers.get("Cache-Control")).toBe("public, max-age=3600");
  });

  it("answers a missing or badly encoded file with 404", async () => {
    expect((await get("/media/missing.jpg"))?.status).toBe(404);
    expect((await get("/media/%E0%A4%A"))?.status).toBe(404);
  });

  it("leaves every other address and method to the site", async () => {
    expect(await get("/private/notes.txt")).toBeNull();
    expect(await get("/articles/media")).toBeNull();
    expect(await get("/media/a.jpg", { method: "POST" })).toBeNull();
  });
});

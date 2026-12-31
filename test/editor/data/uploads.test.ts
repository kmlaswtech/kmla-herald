import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { storeUpload } from "../../../app/features/editor/data/uploads.server";
import { startCloudflare } from "../../cloudflare";

let cloudflare: Awaited<ReturnType<typeof startCloudflare>>;
beforeAll(async () => {
  cloudflare = await startCloudflare();
});
afterAll(() => cloudflare.stop());

const upload = (name: string, body = "file", size = body.length) =>
  storeUpload(cloudflare.files, name, size, body);

describe("uploads", () => {
  it("stores a file under its own address and keeps a readable name", async () => {
    const result = await upload("학교 축제 (1).PDF", "%PDF-1");
    expect(result).toMatchObject({
      address: expect.stringMatching(
        /^\/media\/[0-9a-f]{12}\/학교-축제-1\.pdf$/,
      ) as string,
    });
    const { address } = result as { address: string };
    const stored = await cloudflare.files.get(address.slice(1));
    expect(await stored?.text()).toBe("%PDF-1");
  });

  it("never replaces an earlier upload with the same name", async () => {
    expect(await upload("photo.jpg")).not.toEqual(await upload("photo.jpg"));
  });

  it.each(["page.html", "drawing.svg", "script.js", "story.docx", "noname"])(
    "refuses %s",
    async (name) => {
      expect(await upload(name)).toEqual({
        error: "Only JPG, PNG, WebP and GIF pictures and PDFs can be uploaded.",
      });
    },
  );

  it("refuses empty and oversized files before reading them", async () => {
    expect(await upload("a.pdf", "")).toEqual({ error: "This file is empty." });
    expect(await upload("a.pdf", "x", 96 * 1024 * 1024)).toEqual({
      error: "PDFs can be up to 95 MB.",
    });
    expect(await upload("a.jpg", "x", 21 * 1024 * 1024)).toEqual({
      error: "Pictures can be up to 20 MB.",
    });
  });
});

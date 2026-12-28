import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { convertWordFile } from "../../scripts/word-files.ts";

describe("Word stories", () => {
  let converted: Awaited<ReturnType<typeof convertWordFile>>;
  beforeAll(async () => {
    converted = await convertWordFile(
      await readFile("test/fixtures/content/media/word-story.docx"),
      (name) => `/media/word/x/${name}`,
    );
  });

  it("keeps formatting, links, headings and Korean text", () => {
    expect(converted.html).toContain("<strong>written in Word</strong>");
    expect(converted.html).toContain("<em>uploaded</em>");
    expect(converted.html).toContain("워드로 쓴 기사입니다.");
    expect(converted.html).toContain("<h2>A second heading</h2>");
    expect(converted.html).toContain(
      '<a href="https://kmla.hs.kr">the school</a>',
    );
  });

  it("leaves out a line styled as the title, which the form already has", () => {
    expect(converted.html).not.toContain("Typed title");
  });

  it("takes photos out as files and gives them their Word caption", () => {
    expect(converted.html).toContain(
      '<figure><img alt="A person in a chair" src="/media/word/x/1.jpeg" /><figcaption>An interview in progress</figcaption></figure>',
    );
    expect(converted.images.map((image) => image.name)).toEqual(["1.jpeg"]);
    expect(converted.images[0].data.length).toBeGreaterThan(1000);
  });

  it("fails on a file that is not a Word document", async () => {
    await expect(
      convertWordFile(Buffer.from("not a document"), (name) => name),
    ).rejects.toThrow();
  });
});

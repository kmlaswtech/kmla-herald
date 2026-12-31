import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { convertWordFile } from "../../../app/features/editor/data/word-file";

describe("Word stories", () => {
  let html: string;
  const pictures: File[] = [];
  beforeAll(async () => {
    html = await convertWordFile(
      { buffer: await readFile("test/fixtures/media/word-story.docx") },
      (picture) => {
        pictures.push(picture);
        return Promise.resolve(`/media/word/x/${picture.name}`);
      },
    );
  });

  it("keeps formatting, links, headings and Korean text", () => {
    expect(html).toContain("<strong>written in Word</strong>");
    expect(html).toContain("<em>uploaded</em>");
    expect(html).toContain("워드로 쓴 기사입니다.");
    expect(html).toContain("<h2>A second heading</h2>");
    expect(html).toContain('<a href="https://kmla.hs.kr">the school</a>');
  });

  it("leaves out a line styled as the title, which the form already has", () => {
    expect(html).not.toContain("Typed title");
  });

  it("takes photos out as files and gives them their Word caption", () => {
    expect(html).toContain(
      '<figure><img alt="A person in a chair" src="/media/word/x/1.jpeg" /><figcaption>An interview in progress</figcaption></figure>',
    );
    expect(pictures.map((picture) => picture.name)).toEqual(["1.jpeg"]);
    expect(pictures[0].size).toBeGreaterThan(1000);
  });

  it("fails on a file that is not a Word document", async () => {
    await expect(
      convertWordFile({ buffer: Buffer.from("not a document") }, () =>
        Promise.resolve(""),
      ),
    ).rejects.toThrow();
  });
});

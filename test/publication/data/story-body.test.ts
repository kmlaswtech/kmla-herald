import { describe, expect, it } from "vitest";
import { cleanStoryHtml } from "../../../app/features/publication/data/story-body.server";
import { hasContent } from "../../../app/features/publication/model/content";

describe("story text", () => {
  it("keeps the editor's formatting, links, photos and tables", () => {
    const html = [
      "<h2>Part one</h2>",
      '<p><strong>Bold</strong>, <em>slanted</em>, <u>under</u>, <s>gone</s> and H<sub>2</sub>O. <a href="https://kmla.hs.kr">school</a></p>',
      "<ul><li><p>one</p></li></ul>",
      "<blockquote><p>quoted</p></blockquote>",
      '<figure><img src="/media/a/b.webp" alt="Shelves" loading="lazy" /><figcaption>Second floor</figcaption></figure>',
      '<table><tbody><tr><td colspan="2" rowspan="1"><p>cell</p></td></tr></tbody></table>',
    ].join("");
    expect(cleanStoryHtml(html)).toBe(html);
  });

  it("keeps the story title as the page's only top heading", () => {
    expect(cleanStoryHtml("<h1>Part one</h1>")).toBe("<h2>Part one</h2>");
  });

  it("drops anything that could run code or load a foreign page", () => {
    const html = cleanStoryHtml(
      [
        "<script>alert(1)</script>",
        '<img src="/media/a.jpg" onerror="alert(1)">',
        '<a href="javascript:alert(1)">bad</a>',
        '<img src="data:image/svg+xml;base64,AAAA">',
        '<iframe src="https://example.com"></iframe>',
        '<p style="position:fixed" class="masthead">styled</p>',
      ].join(""),
    );
    expect(html).not.toMatch(
      /script|onerror|javascript:|data:|iframe|style=|class=|alert/,
    );
    expect(html).toContain("styled");
    expect(html).toContain("bad");
  });

  it("knows an empty editor from a story", () => {
    expect(hasContent("")).toBe(false);
    expect(hasContent("<p></p><p>&nbsp; <br></p>")).toBe(false);
    expect(hasContent("<p>Hi</p>")).toBe(true);
    expect(hasContent('<figure><img src="/media/a.webp" /></figure>')).toBe(
      true,
    );
  });
});

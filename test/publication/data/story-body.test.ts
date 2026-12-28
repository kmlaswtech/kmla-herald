import { describe, expect, it } from "vitest";
import { renderStoryBody } from "../../../app/features/publication/data/story-body.server";

const render = (text: string) => renderStoryBody(text).replace(/\n+/g, "");

describe("story text", () => {
  it("keeps plain paragraphs as they were", () => {
    expect(render("First paragraph.\n\nSecond & last.")).toBe(
      "<p>First paragraph.</p><p>Second &amp; last.</p>",
    );
  });

  it("shows the editor's formatting and links", () => {
    expect(render("**Bold**, *slanted*, ++under++ and ~~gone~~.")).toBe(
      "<p><strong>Bold</strong>, <em>slanted</em>, <u>under</u> and <del>gone</del>.</p>",
    );
    expect(render("See [the school](https://kmla.hs.kr).")).toBe(
      '<p>See <a href="https://kmla.hs.kr">the school</a>.</p>',
    );
    expect(render("- one\n- two\n\n> quoted")).toBe(
      "<ul><li>one</li><li>two</li></ul><blockquote><p>quoted</p></blockquote>",
    );
    expect(render("C++ and C++ stay.")).toBe("<p>C++ and C++ stay.</p>");
  });

  it("keeps the story title as the page's only top heading", () => {
    expect(render("# Part one\n\n## Part two")).toBe(
      "<h2>Part one</h2><h2>Part two</h2>",
    );
  });

  it("turns a photo's alt text into its caption", () => {
    expect(render("![Shelves & light](/media/library.jpg)")).toBe(
      '<figure><img src="/media/library.jpg" alt="Shelves &amp; light" loading="lazy" /><figcaption>Shelves &amp; light</figcaption></figure>',
    );
  });

  it("does not caption a photo with its file name, which the editor fills in", () => {
    const bare =
      '<figure><img src="/media/img-1234.jpg" alt="" loading="lazy" /></figure>';
    expect(render("![IMG 1234.JPG](/media/img-1234.jpg)")).toBe(bare);
    expect(render("![img-1234](/media/img-1234.jpg)")).toBe(bare);
    expect(render("![](/media/img-1234.jpg)")).toBe(bare);
  });

  it("drops anything that could run code or load a foreign page", () => {
    const html = render(
      [
        "<script>alert(1)</script>",
        '<img src="/media/a.jpg" onerror="alert(1)">',
        "[bad](javascript:alert(1)) ![x](data:image/svg+xml;base64,AAAA)",
        '<iframe src="https://example.com"></iframe>',
        '<p style="position:fixed" class="masthead">styled</p>',
      ].join("\n\n"),
    );
    expect(html).not.toMatch(
      /script|onerror|javascript:|data:|iframe|style=|class=|alert/,
    );
    expect(html).toContain("styled");
    expect(html).toContain("bad");
  });
});

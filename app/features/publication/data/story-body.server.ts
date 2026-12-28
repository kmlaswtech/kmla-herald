import { Marked, type Tokens } from "marked";
import sanitizeHtml from "sanitize-html";

// Story text is the Markdown that Pages CMS's visual editor saves.
const markdown = new Marked({
  gfm: true,
  extensions: [
    {
      // The editor saves underlined text as ++text++.
      name: "underline",
      level: "inline",
      start: (source) => source.indexOf("++"),
      tokenizer(source) {
        const match = /^\+\+(?=\S)([^\n]*?\S)\+\+/.exec(source);
        if (!match) return undefined;
        return {
          type: "underline",
          raw: match[0],
          tokens: this.lexer.inlineTokens(match[1]),
        };
      },
      renderer(token) {
        return `<u>${this.parser.parseInline(token.tokens ?? [])}</u>`;
      },
    },
  ],
  renderer: {
    // A photo on its own line, not inside a sentence, is a captioned figure.
    paragraph({ tokens }) {
      const parts = tokens.filter((token) => token.raw.trim());
      if (parts.length && parts.every((token) => token.type === "image")) {
        return parts.map((token) => figure(token as Tokens.Image)).join("\n");
      }
      return false;
    },
  },
});

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** The editor fills a new photo's alt text with its file name, which describes nothing. */
function isFileName(text: string, href: string) {
  const plain = (value: string) =>
    value
      .toLowerCase()
      .replace(/\.(jpe?g|png|webp|gif|avif|heic)$/, "")
      .replace(/[^\p{L}\p{N}]+/gu, "-");
  return (
    /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(text) ||
    plain(text) === plain(href.slice(href.lastIndexOf("/") + 1))
  );
}

function figure({ href, text }: Tokens.Image) {
  const caption = isFileName(text.trim(), href) ? "" : escapeHtml(text.trim());
  return `<figure><img src="${escapeHtml(href)}" alt="${caption}">${
    caption && `<figcaption>${caption}</figcaption>`
  }</figure>`;
}

/** The editor's text as safe HTML. */
export function renderStoryBody(text: string) {
  return cleanStoryHtml(markdown.parse(text, { async: false }));
}

/** Anything outside this list is dropped; its words stay. */
export function cleanStoryHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      ...["p", "br", "hr", "h2", "h3", "h4", "blockquote", "ul", "ol", "li"],
      ...["strong", "b", "em", "i", "u", "s", "del", "sub", "sup", "code"],
      ...["pre", "a", "figure", "figcaption", "img"],
      ...["table", "thead", "tbody", "tr", "th", "td"],
    ],
    allowedAttributes: {
      a: ["href"],
      img: ["src", "alt", "loading"],
      ol: ["start"],
      th: ["align"],
      td: ["align"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
    allowProtocolRelative: false,
    exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
    transformTags: {
      // The story title is the page's only top heading.
      h1: "h2",
      h5: "h4",
      h6: "h4",
      img: sanitizeHtml.simpleTransform("img", { loading: "lazy" }),
    },
  });
}

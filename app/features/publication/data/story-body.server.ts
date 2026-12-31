import sanitizeHtml from "sanitize-html";

/** Story HTML before it is stored and before it is shown. Anything not listed is dropped; its words stay. */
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
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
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

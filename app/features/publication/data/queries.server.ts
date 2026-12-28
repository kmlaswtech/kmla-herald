import { archiveEditions } from "~/features/publication/content/editions";
import { readFrontPageView } from "../model/front-page";
import {
  parseEach,
  readCollection,
  readWordFile,
} from "../../../shared/content.server";
import {
  mergeEditions,
  parseArticle,
  parseEdition,
  sortArticles,
} from "../model/content";
import { cleanStoryHtml, renderStoryBody } from "./story-body.server";

const articles = sortArticles(
  parseEach(readCollection("articles"), (entry) => {
    const article = parseArticle(entry.stem, entry.text);
    // An unreadable Word file hides its story instead of publishing an empty one.
    if (article?.word) readWordFile(article.word);
    return article;
  }),
);
const editions = mergeEditions(
  parseEach(readCollection("editions"), (entry) =>
    parseEdition(entry.stem, entry.text),
  ),
  archiveEditions,
);

export function getFrontPage(request: Request) {
  const { section, layout } = readFrontPageView(
    new URL(request.url).searchParams,
  );
  return {
    section,
    layout,
    articles: section
      ? articles.filter((article) => article.category === section)
      : articles,
    latest: editions[0],
    recentEditions: editions.slice(1, 5),
  };
}

export function getArticle(slug: string) {
  const article = articles.find((item) => item.id === slug);
  if (!article) throw new Response("Article not found", { status: 404 });
  return {
    article,
    bodyHtml:
      renderStoryBody(article.body) +
      (article.word ? cleanStoryHtml(readWordFile(article.word)) : ""),
  };
}

export function getEditions() {
  return editions;
}

export function getEdition(issue: string) {
  const edition = editions.find((item) => item.id === issue);
  if (!edition) throw new Response("Edition not found", { status: 404 });
  return edition;
}

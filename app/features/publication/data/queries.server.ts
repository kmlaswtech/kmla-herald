import { env } from "cloudflare:workers";
import { archiveEditions } from "~/features/publication/content/editions";
import {
  parseEach,
  readContent,
  readContentItem,
} from "../../../shared/content.server";
import { koreaDay } from "../../../shared/korea-day";
import {
  mergeEditions,
  parseArticle,
  parseEdition,
  previewArticle,
  sortArticles,
} from "../model/content";
import { readFrontPageView } from "../model/front-page";
import { cleanStoryHtml } from "./story-body.server";

export async function getFrontPage(request: Request) {
  const { section, layout } = readFrontPageView(
    new URL(request.url).searchParams,
  );
  const [stories, editions] = await Promise.all([
    readContent(env.DB, "stories"),
    getEditions(),
  ]);
  const articles = sortArticles(
    parseEach(stories, ({ id, fields }) => parseArticle(id, fields)),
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

/** A published story, or its draft when `canPreview` says this reader is an editor. */
export async function getArticle(
  slug: string,
  canPreview: () => Promise<boolean>,
) {
  const item = await readContentItem(env.DB, "stories", slug);
  if (item) {
    const [published] = parseEach([item], ({ fields }) =>
      parseArticle(slug, fields),
    );
    const article =
      published ??
      ((await canPreview())
        ? previewArticle(slug, item.fields, koreaDay(new Date()))
        : undefined);
    if (article) {
      return {
        article,
        bodyHtml: cleanStoryHtml(article.body),
        preview: !published,
      };
    }
  }
  throw new Response("Article not found", { status: 404 });
}

export async function getEditions() {
  const items = await readContent(env.DB, "editions");
  return mergeEditions(
    parseEach(items, ({ fields }) => parseEdition(fields)),
    archiveEditions,
  );
}

export async function getEdition(issue: string) {
  const edition = (await getEditions()).find((item) => item.id === issue);
  if (!edition) throw new Response("Edition not found", { status: 404 });
  return edition;
}

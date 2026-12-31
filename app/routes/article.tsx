import { Link } from "react-router";
import type { Route } from "./+types/article";
import { currentEditor } from "../features/editor/data/session.server";
import { getArticle } from "../features/publication/data/queries.server";
import { ArticleReader } from "../features/publication/components/article-reader";
import { publicationMetadata } from "../features/publication/model/metadata";

export function loader({ params, request }: Route.LoaderArgs) {
  return getArticle(params.slug, async () => !!(await currentEditor(request)));
}
export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "Article not found · Minjok Herald" }];
  const { article } = loaderData;
  return publicationMetadata({
    title: article.title,
    description: article.deck,
    path: `/articles/${article.id}`,
    image: article.image,
    article: true,
  });
}
export default function Article({ loaderData }: Route.ComponentProps) {
  return (
    <>
      {loaderData.preview && (
        <p className="preview-note">
          Draft preview. Only editors can see this.{" "}
          <Link to={`/editor/stories/${loaderData.article.id}`}>Edit</Link>
        </p>
      )}
      <ArticleReader
        article={loaderData.article}
        bodyHtml={loaderData.bodyHtml}
      />
    </>
  );
}

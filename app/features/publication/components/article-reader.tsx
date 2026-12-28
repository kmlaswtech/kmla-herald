import { Link } from "react-router";
import type { HeraldArticle } from "~/features/publication/model/types";

export function ArticleReader({
  article,
  bodyHtml,
}: {
  article: HeraldArticle;
  /** Already sanitized by `data/story-body.server.ts`. */
  bodyHtml: string;
}) {
  return (
    <main id="content" className="page-content article-page">
      <Link className="text-link" to="/">
        ← Back to stories
      </Link>
      <article>
        <header className="article-heading">
          <p className="section-label">{article.category}</p>
          <h1>{article.title}</h1>
          <p className="article-deck">{article.deck}</p>
          <p className="byline">Minjok Herald · {article.date}</p>
        </header>
        <figure>
          <img
            className="article-photo"
            src={article.image}
            width="1200"
            height="800"
            alt={article.credit}
          />
          {article.credit && <figcaption>{article.credit}</figcaption>}
        </figure>
        {bodyHtml && (
          <div
            className="article-body"
            dangerouslySetInnerHTML={{ __html: bodyHtml }}
          />
        )}
        {article.pdf && (
          <div className="story-pdf">
            <div className="reader-actions">
              <a
                className="button primary"
                href={article.pdf}
                target="_blank"
                rel="noreferrer"
              >
                Open PDF in new tab ↗
              </a>
              <a className="button" href={article.pdf} download>
                Download PDF
              </a>
            </div>
            <iframe
              loading="lazy"
              title={`${article.title} PDF`}
              src={`${article.pdf}#view=FitH`}
            />
          </div>
        )}
      </article>
    </main>
  );
}

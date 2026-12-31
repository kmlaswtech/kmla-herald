import { env } from "cloudflare:workers";
import { Link } from "react-router";
import type { Route } from "./+types/history";
import { readHistory } from "../../features/editor/data/content.server";
import { requireEditor } from "../../features/editor/data/session.server";
import { formatMoment, kindLabels } from "../../features/editor/model/labels";

export async function loader({ request }: Route.LoaderArgs) {
  await requireEditor(request);
  return { entries: await readHistory(env.DB) };
}

export default function History({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <div className="list-heading">
        <h1>History</h1>
      </div>
      <p className="small-note">
        The latest 200 changes. Open any version to read it or bring it back,
        even after a deletion.
      </p>
      {loaderData.entries.length ? (
        <ul className="item-list">
          {loaderData.entries.map((entry) => (
            <li key={entry.id}>
              <div>
                <span>
                  <b>{entry.editor}</b> {entry.action}{" "}
                  {entry.kind === "people" ? (
                    entry.title !== entry.editor && entry.title
                  ) : (
                    <>
                      the {kindLabels[entry.kind].one} <b>{entry.title}</b>
                    </>
                  )}
                </span>
                <span>{formatMoment(entry.at)}</span>
              </div>
              {entry.kind !== "people" && (
                <Link
                  className="plain-button"
                  to={`/editor/${entry.kind}/${entry.itemId}?version=${entry.id}`}
                >
                  Open this version
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-list">Nothing has changed yet.</p>
      )}
    </>
  );
}

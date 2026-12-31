import { env } from "cloudflare:workers";
import { Link } from "react-router";
import type { Route } from "./+types/list";
import { requireEditor } from "../../features/editor/data/session.server";
import { readKind } from "../../features/editor/model/kinds";
import { kindLabels } from "../../features/editor/model/labels";
import { listItems } from "../../features/editor/data/content.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const kind = readKind(params.kind);
  await requireEditor(request);
  return { kind, items: await listItems(env.DB, kind) };
}

export default function List({ loaderData }: Route.ComponentProps) {
  const { kind, items } = loaderData;
  const { one, many } = kindLabels[kind];
  return (
    <>
      <div className="list-heading">
        <h1>{many}</h1>
        <Link className="button primary" to={`/editor/${kind}/new`}>
          New {one}
        </Link>
      </div>
      {kind === "editions" && (
        <p className="small-note">
          Editions up to 72 are in the permanent archive and are not listed
          here.
        </p>
      )}
      {items.length ? (
        <ul className="item-list">
          {items.map((item) => (
            <li key={item.id}>
              <Link to={`/editor/${kind}/${item.id}`}>
                <strong>{item.title}</strong>
                <span>{item.detail}</span>
              </Link>
              <span className={item.draft ? "tag" : "tag live"}>
                {item.draft ? "Draft" : "On the site"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-list">No {many.toLowerCase()} yet.</p>
      )}
    </>
  );
}

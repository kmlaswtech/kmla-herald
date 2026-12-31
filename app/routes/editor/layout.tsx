import { Form, Link, NavLink, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { requireEditor } from "../../features/editor/data/session.server";
import { kindLabels } from "../../features/editor/model/labels";
import { contentKinds } from "../../features/editor/model/kinds";
import "../../styles/editor.css";

export async function loader({ request }: Route.LoaderArgs) {
  return { editor: await requireEditor(request) };
}

export function headers() {
  return {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    // Another site must not be able to show the editor inside its own page.
    "X-Frame-Options": "DENY",
    "X-Robots-Tag": "noindex",
  };
}

export function meta() {
  return [{ title: "Editor · Minjok Herald" }];
}

export default function EditorLayout({ loaderData }: Route.ComponentProps) {
  return (
    <div className="editor">
      <header className="editor-bar">
        <Link to="/" className="editor-brand">
          Minjok Herald
        </Link>
        <nav aria-label="Editor">
          {contentKinds.map((kind) => (
            <NavLink key={kind} to={`/editor/${kind}`}>
              {kindLabels[kind].many}
            </NavLink>
          ))}
          <NavLink to="/editor/people">People</NavLink>
          <NavLink to="/editor/history">History</NavLink>
        </nav>
        <Form method="post" action="/editor/sign-in">
          <span>{loaderData.editor.name}</span>
          <button className="plain-button" name="intent" value="sign-out">
            Sign out
          </button>
        </Form>
      </header>
      <main id="content">
        <Outlet />
      </main>
    </div>
  );
}

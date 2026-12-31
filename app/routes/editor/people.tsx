import { env } from "cloudflare:workers";
import { data } from "react-router";
import type { Route } from "./+types/people";
import { People } from "../../features/editor/components/people";
import {
  cancelInvitation,
  createInvitation,
  listPeople,
  removeEditor,
} from "../../features/editor/data/people.server";
import { requireEditor } from "../../features/editor/data/session.server";
import { formText, requireSameSiteForm } from "../../shared/request.server";

export async function loader({ request }: Route.LoaderArgs) {
  const editor = await requireEditor(request);
  return { me: editor.id, ...(await listPeople(env.DB, Date.now())) };
}

export async function action({ request }: Route.ActionArgs) {
  requireSameSiteForm(request);
  const editor = await requireEditor(request);
  const form = await request.formData();
  const now = Date.now();
  const intent = formText(form, "intent");
  if (intent === "cancel") {
    await cancelInvitation(env.DB, formText(form, "invitation"));
    return null;
  }
  const id = Number(formText(form, "editor")) || undefined;
  if (intent === "remove" && id) {
    await removeEditor(env.DB, id, editor, now);
    return null;
  }
  // A link for someone already on the list, or for a new name.
  const { editors } = await listPeople(env.DB, now);
  const known = editors.find((item) => item.id === id);
  const name = (known?.name ?? formText(form, "name")).trim().slice(0, 60);
  if (!name || (id && !known)) {
    return data({ error: "Type a name first." }, 400);
  }
  if (!known && editors.some((item) => item.name === name)) {
    const error = `${name} is already an editor. Use “New link” beside their name, or add something to tell them apart.`;
    return data({ error }, 400);
  }
  const token = await createInvitation(env.DB, {
    name,
    editorId: known?.id,
    by: editor.name,
    now,
  });
  // After #, the token never reaches server logs or link previews.
  const url = new URL(`/editor/sign-in#${token}`, request.url);
  return { name, link: url.href };
}

export default function PeoplePage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  return <People {...loaderData} result={actionData ?? undefined} />;
}

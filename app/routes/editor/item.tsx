import { env } from "cloudflare:workers";
import { data, redirect } from "react-router";
import type { Route } from "./+types/item";
import { ItemForm } from "../../features/editor/components/item-form";
import {
  deleteItem,
  readItem,
  readVersion,
} from "../../features/editor/data/content.server";
import {
  saveForm,
  type SaveOutcome,
} from "../../features/editor/data/save.server";
import {
  currentEditor,
  requireEditor,
} from "../../features/editor/data/session.server";
import { readKind } from "../../features/editor/model/kinds";
import { hasVotes } from "../../features/polls/data/votes.server";
import { koreaDay } from "../../shared/korea-day";
import { formText, requireSameSiteForm } from "../../shared/request.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const kind = readKind(params.kind);
  await requireEditor(request);
  const entry = new URL(request.url).searchParams.get("version");
  if (params.id === "new") {
    return {
      kind,
      id: null,
      entry,
      fields: { date: koreaDay(new Date()), draft: true },
      version: 0,
      updated: null,
      restoring: false,
      hasVotes: false,
    };
  }
  const [item, earlier, voted] = await Promise.all([
    readItem(env.DB, kind, params.id),
    entry ? readVersion(env.DB, kind, params.id, Number(entry)) : null,
    kind === "polls" ? hasVotes(env.DB, params.id) : false,
  ]);
  const fields = entry ? earlier : item?.fields;
  if (!fields) throw new Response("Not found", { status: 404 });
  return {
    kind,
    id: params.id,
    entry,
    fields,
    version: item?.version ?? 0,
    updated: item && { by: item.updatedBy, at: item.updatedAt },
    restoring: !!entry,
    hasVotes: voted,
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  requireSameSiteForm(request);
  const kind = readKind(params.kind);
  const editor = await currentEditor(request);
  if (!editor) {
    // Sending them away would lose what they typed.
    const message =
      "You have been signed out. Open a new sign-in link in another tab, then save here again.";
    return data({ status: "invalid", message } satisfies SaveOutcome, 401);
  }
  const openedId = params.id === "new" ? null : params.id;
  const form = await request.formData();
  if (openedId && formText(form, "intent") === "delete") {
    await deleteItem(env.DB, kind, openedId, editor.name, Date.now());
    throw redirect(`/editor/${kind}`);
  }
  const outcome = await saveForm(kind, openedId, form, editor);
  if (outcome.status === "saved" && !openedId) {
    throw redirect(`/editor/${kind}/${encodeURIComponent(outcome.id)}`);
  }
  return data(
    outcome,
    { saved: 200, conflict: 409, invalid: 400 }[outcome.status],
  );
}

export default function Item({ loaderData, actionData }: Route.ComponentProps) {
  const { entry, ...item } = loaderData;
  return (
    <ItemForm
      key={`${item.kind}/${item.id}/${entry}`}
      {...item}
      outcome={actionData}
    />
  );
}

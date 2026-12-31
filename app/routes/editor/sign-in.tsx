import { data, redirect } from "react-router";
import type { Route } from "./+types/sign-in";
import { SignIn } from "../../features/editor/components/sign-in";
import {
  currentEditor,
  endSession,
  startSession,
} from "../../features/editor/data/session.server";
import { formText, requireSameSiteForm } from "../../shared/request.server";
import "../../styles/editor.css";

export { headers, meta } from "./layout";

export async function loader({ request }: Route.LoaderArgs) {
  return { name: (await currentEditor(request))?.name ?? null };
}

export async function action({ request }: Route.ActionArgs) {
  requireSameSiteForm(request);
  const form = await request.formData();
  if (formText(form, "intent") === "sign-out") {
    throw redirect("/editor/sign-in", {
      headers: { "Set-Cookie": await endSession(request) },
    });
  }
  const setCookie = await startSession(request, formText(form, "token"));
  if (!setCookie) {
    const error =
      "This link has been used, cancelled or is older than seven days. Ask an editor for a new one.";
    return data({ error }, 400);
  }
  throw redirect("/editor", { headers: { "Set-Cookie": setCookie } });
}

export default function SignInPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  return <SignIn name={loaderData.name} error={actionData?.error} />;
}

import { env } from "cloudflare:workers";
import { data } from "react-router";
import type { Route } from "./+types/upload";
import { currentEditor } from "../../features/editor/data/session.server";
import { storeUpload } from "../../features/editor/data/uploads.server";
import { requireSameSiteForm } from "../../shared/request.server";

/** Receives one file as the request body, so a 50 MB PDF streams to R2 without filling memory. */
export async function action({ request }: Route.ActionArgs) {
  requireSameSiteForm(request);
  if (!(await currentEditor(request))) {
    return data({ error: "You have been signed out. Sign in again." }, 401);
  }
  const result = await storeUpload(
    env.FILES,
    new URL(request.url).searchParams.get("name") ?? "",
    Number(request.headers.get("Content-Length")),
    request.body ?? "",
  );
  return data(result, "error" in result ? 400 : 200);
}

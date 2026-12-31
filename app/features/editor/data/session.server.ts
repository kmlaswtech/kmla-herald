import { env } from "cloudflare:workers";
import { redirect } from "react-router";
import { hostCookie, readHostCookie } from "../../../shared/cookies.server";
import { acceptInvitation, readEditor, signOut } from "./people.server";

const cookie = "herald-editor";

export function currentEditor(request: Request) {
  return readEditor(env.DB, readHostCookie(request, cookie), Date.now());
}

/**
 * Every editor loader and action calls this itself: loaders run side by side, so a check in the
 * layout alone would not protect the pages inside it.
 */
export async function requireEditor(request: Request) {
  const editor = await currentEditor(request);
  if (!editor) throw redirect("/editor/sign-in");
  return editor;
}

/** Uses a one-time link; the result is the cookie to set, or null if the link is no longer good. */
export async function startSession(request: Request, token: string) {
  const joined = await acceptInvitation(env.DB, token, Date.now());
  return joined && hostCookie(request, cookie, joined.session);
}

/** Ends this browser's session; the result is the cookie that clears it. */
export async function endSession(request: Request) {
  await signOut(env.DB, readHostCookie(request, cookie));
  return hostCookie(request, cookie, "");
}

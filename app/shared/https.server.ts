import { publicOrigin } from "./public-origin";

/** Votes and saved games belong to one origin, so http visits move to https. Local servers stay. */
export function redirectToHttps(request: Request) {
  const url = new URL(request.url);
  if (url.protocol !== "http:" || url.host !== new URL(publicOrigin).host)
    return null;
  url.protocol = "https:";
  return new Response(null, { status: 308, headers: { Location: url.href } });
}

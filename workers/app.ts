import { env } from "cloudflare:workers";
import { createRequestHandler } from "react-router";
import { redirectToHttps } from "~/shared/https.server";
import { serveStoredFile } from "~/shared/stored-files.server";

const handleRequest = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

// Cloudflare answers files deployed with the site before this Worker runs.
export default {
  async fetch(request: Request) {
    return (
      redirectToHttps(request) ??
      (await serveStoredFile(request, env.FILES)) ??
      handleRequest(request)
    );
  },
};

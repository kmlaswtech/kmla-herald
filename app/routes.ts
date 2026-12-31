import {
  index,
  prefix,
  route,
  type RouteConfig,
} from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("articles/:slug", "routes/article.tsx"),
  route("editions", "routes/editions.tsx"),
  route("editions/:issue", "routes/edition.tsx"),
  route("games", "routes/games.tsx"),
  route("editor/sign-in", "routes/editor/sign-in.tsx"),
  route("editor/upload", "routes/editor/upload.ts"),
  route("editor", "routes/editor/layout.tsx", [
    index("routes/editor/index.ts"),
    route("people", "routes/editor/people.tsx"),
    route("history", "routes/editor/history.tsx"),
    ...prefix(":kind", [
      index("routes/editor/list.tsx"),
      route(":id", "routes/editor/item.tsx"),
    ]),
  ]),
] satisfies RouteConfig;

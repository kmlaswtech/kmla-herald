# Minjok Herald

The independent public newspaper at `herald.kmla.online`: a React Router 8 framework app with
server rendering on Cloudflare Workers and its own story editor. The community site `kmla.online`
lives in `kmlaswtech/kmla-online` and shares no runtime, accounts or database with this app.
Product rules and technical design are in [docs/DESIGN.md](docs/DESIGN.md).

## Layout

- `app/routes.ts` owns every URL: `/`, `/articles/:slug`, `/editions`, `/editions/:issue`,
  `/games`, and the editor's pages under `/editor`. Ask before adding a URL. `app/root.tsx` is the document.
- Dependencies flow `routes → features → shared` (ESLint enforces the outer boundaries). Routes
  stay thin; server I/O lives in feature `data/*.server.ts`. The front page composes the polls
  panel and sudoku card in the route; publication imports neither.
- Stories, semester editions and polls are rows of the D1 table `content`, with their fields as JSON
  (`app/shared/content.server.ts`). Parsers in `app/features/*/model/` check every item when it is
  saved and again when it is read; an invalid item is logged and skipped, never fatal. Drafts never
  reach readers. Change `editor/model/forms.ts` and the parsers together.
- `app/features/editor/` is the editor: sign-in, people, saving, history, uploads and its screens. It
  may use the publication and polls models; they never import it.
- `public/herald/` is the permanent archive (24 edition PDFs, covers, artwork). An edition
  from the editor never replaces an archived issue. Never invent missing editions. Add archived issues
  as described in docs/DESIGN.md.

## Behavior to preserve

- Public reading and voting work without JavaScript or sign-in. Article and edition HTML has
  canonical/Open Graph metadata. No prototype badges or implementation notices in the reader UI.
- Seasons: Blossom (spring), Summer, Autumn, Winter own the palette and fonts. Auto follows
  Korea-time months; a manual choice is a host-only cookie, never an account setting. Season and
  Classic/Magazine controls live in the masthead Display disclosure; layout is a `?layout=` link
  shown only on the front page. SSR reads the preference cookie, so HTML stays private/no-store.
- Phone styles (700px and narrower) live only in `app/styles/mobile.css`; keep desktop unchanged when
  editing them. Phones have no section menu.
- Banner animation covers the banner picture only, one season at a time, and must keep its Animations
  switch in Display, the reduced-motion default, the 30 fps cap and the pause while out of view.
- The edition reader fills the viewport without the masthead and keeps native PDF open/download
  fallbacks, especially on mobile.
- Saves show on the site at once, without a build. Workers have no disk: server code must not use
  `node:fs` or read settings at request time.
- Every loader and action under `/editor` checks the session itself (`requireEditor`), because loaders
  run side by side with the layout's. A signed-out save answers with a message, never a redirect,
  so nobody loses what they typed.
- Editors sign in with one-time links, never passwords. D1 stores only SHA-256 hashes of link and
  session tokens. Opening a link must not use it up (chat apps preview links); its button does. The
  token stays after `#`, out of server logs. Removing an editor ends their sessions and links.
- A save carries the version it was opened at and never silently replaces a newer one. Every save and
  deletion keeps its fields in `history`. Addresses are never reused, even after a deletion.
- All story HTML goes through `cleanStoryHtml`, before it is stored and again before it is shown. Word
  files are converted in the editor's browser; never upload or publish the original `.docx`.
- Uploads go straight to R2 at `/media/<random>/<name>` and are never replaced. Only pictures and PDFs
  are accepted. Photos are redrawn in the browser first, which removes the place they were taken.
  R2 also serves the archive PDFs, which are left out of the deployment
  (`app/shared/stored-files.server.ts`), with byte ranges. R2 credentials belong only to the sync
  workflow's secrets, never the server or `VITE_*`.
- Polls: anonymous, one vote per browser via the HttpOnly `herald-voter` cookie (`__Host-` over
  HTTPS); only the token's SHA-256 is stored. Votes may change until closing; `closes_at` is KST
  and checked by the vote handler; closed polls never reopen, whatever is saved. Totals leave the server only after
  this browser voted or the poll closed. Every form goes through `requireSameSiteForm`.
- `/games` is the daily sudoku, the same for everyone from midnight Korea time. The browser builds
  it from the date alone, to spare the Worker's CPU limit, so any change to `sudoku/model/puzzle.ts`
  or `rating.ts` changes today's puzzle and drops saved progress. Every puzzle must be solvable
  without guessing and be rated four to six minutes. Four wrong numbers end the game; playing at all
  keeps the streak. Progress, times and streaks stay in the
  browser. Its effects are decoration over the board: they never delay play, and the Animations switch
  and reduced-motion default turn them off. The front page's board thumbnail is drawn in the browser too, over an empty grid from the server. The board and its buttons fit one screen, phones included.
- Votes live in Cloudflare D1. `vote_totals` changes in the same batch as `votes`, so pages never
  read every vote. Schema changes are new files in `migrations/`; never edit an applied one.

## Commands and checks

- `npm run dev` (port 5174), `npm run build`, `npm start` (built Worker, port 4174). All run in the
  local Workers runtime with local D1 and R2; no Cloudflare account is needed.
- Settings go in `.env.local` (template `.env.example`); all are optional locally.
- `npm run check`: typegen, TypeScript, ESLint, Prettier and Vitest. `npm run e2e`: builds and
  serves the real output with the sample newspaper in `test/fixtures/`.
- Bug fixes and new logic in `model/` or `data/` go test-first: watch the new Vitest test fail for
  the expected reason before the fix.
- Unit tests live in `test/`, mirroring `app/features/`; Playwright tests in `e2e/`.
- `npm run invite -- "Name" --local` prints an editor link for the local site. Without `--local` it
  writes to the real database: never run that as an agent.
- `npm run deploy` publishes to Cloudflare. Never run it, or any `--remote` command, as an agent.

# Minjok Herald design

The independent newspaper at `herald.kmla.online`. This repository holds both the server-rendered
site and its Pages CMS content. It moved here from `news/` in `kmlaswtech/kmla-online` on
2026-11-19 so editor saves and newspaper code stay out of the community site's history and CI.
It is live since 2026-12-31.

## Product rules

Decided with the user on 2026-11-17: Pages CMS is the newspaper's database, Cloudflare R2 its file
storage, and the newspaper uses no Supabase. There is no login, account, editor unlock, editor
password or editor screen on the site.

### Editing and publishing

- Editors write, edit and delete stories, term editions and polls in Pages CMS
  (app.pagescms.org). An admin or editor-in-chief invites editors one by one by email.
- Every save is a commit; Git history is the activity log, and deleted content can be recovered
  from it.
- A story has a title, category (Feature/News/Editorial/misc), short deck, publication date,
  cover photo, optional credit and its text. Editors choose how to supply the text: write it in
  the visual editor (formatting, links, photos), upload a Word file (`.docx`), or upload a PDF that
  readers see page by page. At least one is needed; if several are given they appear in that
  order. Stories marked draft never appear.
- The 24 archived editions are permanent and are not edited in Pages CMS. A new term edition is
  registered with its number, title, season, PDF and cover and listed with the archive in issue
  order. An existing issue number is never overwritten.
- Content starts empty; with no published stories the front page shows an empty state.
- A malformed file never stops the site; only that item is hidden.

### Polls

- One vote per browser without sign-in. The first vote sets an anonymous cookie; clearing cookies
  allows another vote (accepted). No voter identity is stored.
- One choice per poll, changeable until closing. Totals are shown only after this browser voted
  or after the poll closed.
- Editors set the question, date, 2–6 choices and an optional closing time (Korea time, 24-hour).
  They can close a poll early; a closed poll never reopens. Rewording a choice after voting
  starts drops that choice's votes.
- The sidebar shows up to two open and four closed polls; **View all polls** lists every poll in a
  scrolling archive. Voting works without JavaScript.

### Daily sudoku

Decided with the user on 2026-12-30.

- One puzzle a day at `/games`, the same for every reader, changing at midnight Korea time. The
  front page sidebar shows today's board below the polls, with the reader's own numbers, and links
  to the game.
- Every day is meant to take four to six minutes; there is no easy or hard day.
- Readers get four hearts. A wrong number turns red at once and costs one, and undoing it does not
  give the heart back. At the fourth the game ends and the missing answers are filled in; there is no
  second try that day.
- Readers can keep pencil notes, undo, pause and share their result.
- A streak counts days played in a row, won or lost: the day's first number is enough. The best one is kept too. It shows on the front page,
  beside the timer and in the result, and lasts until a whole day is missed. It belongs to one
  browser. There is no account and no leaderboard: times could be faked.

## Appearance

The supplied `B · Blossom Press · After (hanji)-html.zip` is a visual reference, not executable
code. Its paper, lilac/coral watercolor and blossom images are in `public/herald/brand/`; its
export runtime, vendor React and simulated votes are not shipped. The supplied banner is kept.
Newsreader, Figtree and Caveat Brush are self-hosted through pinned font packages (no Google
Fonts request); their notices and OFL terms ship at `public/herald/brand/font-licenses.txt`.
Cream, rose and green torn-paper button textures are nine-slice border images that keep their
deckled edges at any width. Hover adds a subtle lift; reduced motion suppresses it and keyboard
focus stays visible.

Classic and Magazine layouts both use the seasonal palette. Section and layout are query-string
links that work without JavaScript. Story pages render readable text and canonical/Open Graph
metadata on the server. The sidebar features the latest edition and four compact past links;
`/editions` lists every issue; the PDF route drops the masthead, gives the viewer most of the
viewport and keeps new-tab/download fallbacks.

Phones (700px and narrower) have their own layout in `app/styles/mobile.css`, loaded last; desktop
rules never depend on it. There is no section menu: the shelf and footer lead to the archive, and
the archive and articles link back to the front page. The front page shows one large story followed
by compact rows, and past editions sit two by two. On touch phones the PDF route shows the cover as
a link to the PDF instead of the embedded viewer, which phone browsers render poorly; the hidden
viewer is lazy, so it downloads nothing.

### Seasons

The Summer, Autumn and Winter HTML ZIPs contribute static artwork only, in
`public/herald/themes/{season}/`; the Blossom assets are spring. The native range control has
Auto plus four season stops, clickable labels and arrow/Home/End keys. Auto uses Asia/Seoul
meteorological months (March–May spring, June–August summer, September–November autumn,
December–February winter), re-checks at Korea midnight and on tab focus/visibility, and never
uses geolocation. A manual choice applies immediately and persists in the host-only
`herald-season-v1` cookie (400-day browser limit, renewed when used); Auto deletes it. Without
cookies the choice lasts for the visit. The cookie holds only a validated season. The root loader
renders the chosen season on the first response, so HTML and root loader data are private/no-store.
Without JavaScript the server-chosen theme still applies and the slider is hidden. PDFs keep
their original artwork.

Each banner ships as the supplied 1640px original plus `banner-1640.webp` and
`banner-3280.webp`, and the browser downloads one of the two for its screen. The 3280px file is an
edge-preserving 2x enlargement of the original, not new detail; replace it if a larger export of
the artwork turns up.

Petals (spring), loose grass (summer), leaves (autumn) or snow (winter) drift across the banner
picture only, never the page. They are vector drawings painted once at the screen's resolution
and copied onto one canvas at no more than 30 frames a second, 10–80 pieces by width. Drawing stops
while the banner is out of view or the tab is hidden. The **Banner animation** switch persists in
the host-only `herald-motion-v1` cookie (`on` or `off`, 400 days); with nothing saved, the banner
moves unless the device asks for reduced motion. Without JavaScript the banner is still.

The masthead's top-right **Display** button is a native `<details>` disclosure holding the season
slider, the **Banner animation** switch and, on the front page only, the Classic/Magazine choice. Layout stays a `?layout=` link
that keeps the current section. Scripting adds closing on Escape (focus returns to the button),
outside click or navigation. Without JavaScript the disclosure appears only on the front page.

## Code layout and request flow

```text
app/root.tsx                      document, masthead, fonts and styles
app/routes.ts                     every URL
app/routes/                       thin loaders/actions, metadata and screen wiring
app/shared/content.server.ts      bundled content; invalid files are logged and skipped
app/shared/stored-files.server.ts PDFs and large files from R2, with byte ranges
app/shared/fields.ts              YAML/frontmatter field checks shared by parsers
app/features/publication/
  components/                     front page, stories, editions, full-window reader
  content/editions.ts             permanent archive catalog
  data/queries.server.ts          stories + new editions from content, merged with the archive
  model/content.ts                story/edition parsing, ordering and media addresses
  model/front-page.ts             ?section= / ?layout= view
  model/metadata.ts               canonical and social card metadata
  model/season.ts                 Korea-time seasonal calendar
  model/types.ts                  story, edition and category types
  data/theme.server.ts            initial server theme and private response policy
  data/theme-preference.ts        host-only display preference
  components/season-*.tsx         theme state, rollover and accessible slider
  components/display-menu.tsx     Display disclosure
app/features/polls/
  model/poll.ts                   poll parsing, KST deadlines, visibility of totals, sidebar order
  data/votes.server.ts            votes and running totals in D1
  data/voter.server.ts            anonymous per-browser voter cookie
  data/request.server.ts          same-site form check, form fields, voter tokens
  components/poll-panel.tsx       current/past polls, archive, vote and results
app/features/sudoku/
  model/puzzle.ts                 the day's puzzle, built from the date
  model/rating.ts                 solves like a person and estimates the time
  model/game.ts                   moves, notes, undo, mistakes and streaks
  data/saved-game.ts              progress and streak in this browser
  components/                     full-screen board, result and front page card
app/entry.server.tsx              streams HTML with web streams, as Workers require
workers/app.ts                    Worker entry: R2 files, then React Router
wrangler.jsonc                    Worker name, D1 and R2 bindings
migrations/                       D1 schema
app/styles/                       palette, layouts and poll styles
content/                          Pages CMS content (see below)
public/herald/                    permanent archive and artwork
scripts/run.mjs                   dev/build/preview with staged uploads and local D1/R2
test/                             Vitest unit tests and content fixtures
e2e/newspaper.spec.ts             public HTML, PDF, mobile, layout, voting and 404 flows
e2e/sudoku.spec.ts                solving, saving, pausing and fitting the screen
```

Request → Cloudflare serves a deployed file if one matches → otherwise the Worker: R2 for
`/herald/` and `/media/`, else SSR route → bundled content (plus D1 for polls) → HTML + metadata →
optional hydration.

## Content

| Collection        | File                             | Fields                                                                                           |
| ----------------- | -------------------------------- | ------------------------------------------------------------------------------------------------ |
| Stories           | `content/articles/<id>.md`       | title, category (Feature/News/Editorial/misc), deck, date, image, credit, draft, body, word, pdf |
| Semester editions | `content/editions/edition-N.yml` | number, title, season, cover, pdf, pages                                                         |
| Polls             | `content/polls/<id>.yml`         | question, date, options (2–6), closes_at (KST `YYYY-MM-DD HH:mm`), closed, draft                 |

The file name is the story or poll URL id; an edition's id is `edition-<number>`, matching the
archive, and an archived issue is never replaced. The server re-validates every file and
logs and skips an invalid one.

Story bodies are the Markdown saved by the Pages CMS visual editor.
`app/features/publication/data/story-body.server.ts` converts them on the server and keeps only an
allowlist of formatting tags; scripts, embeds, styles and unsafe links are dropped. A photo on its
own line becomes a figure captioned with its ALT text, unless that is just the file name the editor
fills in.

`scripts/word-files.ts` converts uploaded Word files before each dev start and build, because
Workers cannot: HTML goes to ignored `.generated/word/` and is bundled with the content, pictures go
to `/media/word/<file hash>/`. The HTML passes the same allowlist. A line in Word's Title style is
left out, and a Caption paragraph becomes the caption of the picture above it. The original
`.docx` is neither deployed nor copied to R2, but it stays readable in this public repository. An
unreadable file hides only its story.

Workers have no disk, so `import.meta.glob` bundles the content folder into the Worker at build
time and it is parsed once per Worker start. Pages CMS commits to this repository, so each save
must rebuild and redeploy the site. CI ignores pushes that change only `content/`.

## Media

Pages CMS uploads into `content/media/` and writes `/media/...` paths. Images are deployed with the
site. PDFs and any file over 25 MiB are not: Cloudflare refuses larger site files, and it does not
serve parts of a site file, which PDF viewers use to open a long document quickly. The build leaves
them out and the Worker serves them from R2 at the same address, so links and the download button
stay on one origin.

The D1 database `herald-votes` and the bucket `herald-kmla` are in the Cloudflare account that owns
`kmla.online`.

Pages CMS documents no direct R2 upload, so `.github/workflows/sync-media-to-r2.yml` copies
`content/media/` and the archive PDFs to the bucket; object keys equal site paths without the
leading slash. R2 credentials live only in that workflow's secrets (not yet set). Uploads also stay
in Git history, so each 50 MB edition grows this repository; whether Pages CMS accepts 50 MB uploads
is unverified. If it does not, PDFs need another upload path.

## Polls

The first vote sets an HttpOnly, SameSite=Lax `herald-voter` cookie (`__Host-` prefixed over HTTPS)
holding 256 random bits; only its SHA-256 is stored. Totals reach the browser only after that
browser voted or the poll closed. A poll closes at `closes_at` (stored as UTC) or when an editor
sets `closed`. The vote handler checks the deadline itself, so no timer or job is the boundary.
Choice text identifies stored votes, which `.pages.yml` warns editors about.

Votes post to the front page's own action, so voting works without JavaScript and adds no URL.
Every vote form passes the same-site check. Votes are rows in D1 keyed by voter and poll, so one
browser has one choice per poll. A second table keeps running totals, updated in the same
transaction: D1 bills by rows read, and pages would otherwise read every vote ever cast.

## Daily sudoku

The server only names the Korean day; the browser builds the puzzle from it in a few milliseconds.
The generator fills a grid, empties opposite squares in pairs, and after each pair solves the rest
the way a person would: numbers with one place left in a box or line, squares with one number left,
and at most one step that only rules numbers out. Finishing that way also proves there is exactly
one solution. It stops at 29–34 printed numbers and an estimated 4:15–5:45.

The estimate adds up how long each step takes to spot, less when several are on offer. Its numbers
(`secondsToSpot` in `rating.ts`) are a judgement for a practised player, not measurements: if real
readers finish much faster or slower, change them there.

## Local commands

- `npm run dev`: development server on `http://127.0.0.1:5174`.
- `npm run build`: `build/client` and `build/server`. `npm start`: the built Worker on port 4174.
- Both servers run Cloudflare's local Workers runtime with D1 and R2 kept in ignored `.wrangler/`;
  no account is needed. The first `npm start` copies the archive PDFs into local R2 (about 15 s).
- `npm run check`: types, lint, formatting and unit tests. `npm run e2e`: builds and serves the
  real output against `test/fixtures/content/`; `E2E_BASE_URL` targets a running server instead.
- Settings go in `.env.local` (template `.env.example`): `HERALD_CONTENT_DIR`,
  `HERALD_STATE_DIR`. Neither is required, and neither affects the deployed site.
- `scripts/run.mjs` copies `content/media/` into ignored `public/media/` before dev/build; restart
  dev after pulling new uploads. The archive and staged uploads are excluded from Vite's watcher.
- `react-router` and `@react-router/dev` are pinned to one version; upgrade them together.
- `@cloudflare/vite-plugin` stays on 1.x: 2.x drops `wrangler.jsonc` for a new configuration file.

## Remaining work before launch

- Connect this repository to Pages CMS (install its GitHub app on this repository only) and
  invite editors by email.
- Add the sync workflow's secrets and variables and run it once, so the PDFs exist in R2. Check
  whether Pages CMS accepts 50 MB PDFs.
- Connect this repository to the Worker `herald-kmla` in Workers Builds: production branch
  `main`, build `npm run build`, deploy `npm run deploy`. Its token needs D1 edit access for
  migrations. Turn off builds for other branches: the deploy command always publishes.
- Test on the `workers.dev` address, then attach `herald.kmla.online` and turn `workers.dev` off so
  only one address is indexed. Compare real CPU time with the plan's limit.
- Agents do not deploy production.

## Permanent archive

`app/features/publication/content/editions.ts` is the archive catalog, newest issue first. Each
entry records the source filename in a comment plus the stable ID, issue, title, display date,
PDF URL, cover URL and page count. Missing issue numbers are gaps in the supplied collection; do
not add placeholders. It holds issues 72, 71, 70, 69, 68, 67, 65, 60, 59, 57, 56, 55, 54, 53, 52,
50, 49, 48, 47, 46, 44, 43, 2 and 1, about 365 MiB of PDFs; the largest is 48,718,029 bytes.
`70th-edition.pdf` is the supplied `Minjok Herald_70th Edition_PDF Version.pdf`; the other PDFs
are in `public/herald/editions/` and the covers in `public/herald/covers/` are first-page renders.
`banner.png` is the supplied cherry-blossom artwork, unmodified.

New term editions normally come through Pages CMS. To add an older issue to the archive:

1. Copy only the final PDF into `public/herald/editions/` with a stable issue filename. Do not
   overwrite an existing issue without checking it.
2. Render its first page to a small JPEG in `public/herald/covers/`, check the issue, title, date
   and page count against the cover, and add a catalog entry in newest-first order.
3. Check the archive, PDF open/download links, layout and the production build, then commit the
   files and catalog together.

GitHub warns above 50 MiB and blocks files above 100 MiB; every supplied PDF fits.

Source reconciliation: `MH Final Version for real.pdf` identifies itself on the cover as the 68th
edition, September 2023. The file labeled 56th has a cover printed "57th"; its supplied sequence is
kept as 56th. Some filename month codes differ from printed cover dates (46th, 59th, 60th, 67th);
display labels follow the printed cover. Issues with no verified cover date use a neutral label.
No print content was corrected or rewritten.

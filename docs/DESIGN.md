# Minjok Herald design

The independent newspaper at `herald.kmla.online`. This repository holds the server-rendered
site and its editor. It moved here from `news/` in `kmlaswtech/kmla-online` on 2026-11-19 so
newspaper code stays out of the community site's history and CI.
It is live since 2026-12-31.

## Product rules

Decided with the user on 2026-12-31, replacing Pages CMS before it was ever used: the newspaper has
its own editor at `/editor`, Cloudflare D1 is its database and R2 its file storage. Editors need no
GitHub account. The newspaper uses no Supabase and shares no accounts with the community site.
Readers never sign in.

### Editing and publishing

- Editors write, edit and delete stories, semester editions and polls at `/editor`. A save shows on
  the site at once.
- Every editor can do everything, including inviting and removing people. Nobody can remove
  themselves, so there is always someone left who can invite.
- An invitation is a link that works once within seven days. It signs that browser in until the
  editor signs out, is removed, or stays away for 90 days. Another device needs another link, which
  editors make for themselves or each other. There are no passwords or emails to manage.
- A story has a title, category (Feature/News/Editorial/misc), short deck, publication date,
  cover photo, optional credit and its text. The text is written in a visual editor (formatting,
  links, captioned photos) or filled in from a Word file (`.docx`), after which it can still be edited.
  A PDF that readers see page by page can follow the text or replace it.
- A draft needs only a headline, so an unfinished story can be saved. Drafts never appear to
  readers; editors can preview a draft at its future address.
- If two people edit the same item, the second save is held back until its writer decides whether to
  replace the first.
- The history lists who changed what. Any earlier version, or a deleted item, can be opened and
  saved again.
- An item keeps its address when its title changes, and no address is ever given to another item.
- The 24 archived editions are permanent and are not in the editor. A new semester edition is
  registered with its number, title, season, PDF and cover and listed with the archive in issue
  order. An existing issue number is never overwritten.
- Content starts empty; with no published stories the front page shows an empty state.
- An invalid item never stops the site; only that item is hidden.

### Polls

- One vote per browser without sign-in. The first vote sets an anonymous cookie; clearing cookies
  allows another vote (accepted). No voter identity is stored.
- One choice per poll, changeable until closing. Totals are shown only after this browser voted
  or after the poll closed.
- Editors set the question, date, 2–6 choices and an optional closing time (Korea time, 24-hour).
  They can close a poll early; a closed poll never reopens, whatever is saved over it. Rewording a choice after voting
  starts drops that choice's votes.
- The sidebar shows up to two open and four closed polls; **View all polls** lists every poll in a
  scrolling archive. Voting works without JavaScript.

### Daily sudoku

Decided with the user on 2026-12-30.

- One puzzle a day at `/games`, the same for every reader, changing at midnight Korea time. The
  front page sidebar shows today's board below the polls, with the reader's own numbers, and links
  to the game.
- Every day is meant to take four to six minutes; there is no easy or hard day. Puzzles became easier
  on 2027-01-03, after the first two took a reader about 13 minutes each.
- Readers get four hearts. A wrong number turns red at once and costs one, and undoing it does not
  give the heart back. At the fourth the game ends and the missing answers are filled in; there is no
  second try that day.
- Readers can keep pencil notes, undo, pause and share their result.
- Decided on 2027-01-01 after a preview: a finished row, column or block flips to deep blue in a wave
  from the last number. A wrong number turns its square dark red, shakes the board and breaks a heart.
  Running out of hearts grays the board under an "Out of hearts" stamp before the answers appear. Solving sends the
  wave over the whole board, then a "Solved!" stamp and the season's snow, petals or leaves.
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
while the banner is out of view or the tab is hidden. The **Animations** switch persists in
the host-only `herald-motion-v1` cookie (`on` or `off`, 400 days); with nothing saved, the banner
moves unless the device asks for reduced motion. Without JavaScript the banner is still. The same
choice covers the sudoku's effects.

The masthead's top-right **Display** button is a native `<details>` disclosure holding the season
slider, the **Animations** switch and, on the front page only, the Classic/Magazine choice. Layout stays a `?layout=` link
that keeps the current section. Scripting adds closing on Escape (focus returns to the button),
outside click or navigation. Without JavaScript the disclosure appears only on the front page.

## Code layout and request flow

```text
app/root.tsx                      document, masthead, fonts and styles
app/routes.ts                     every URL
app/routes/                       thin loaders/actions, metadata and screen wiring
app/shared/content.server.ts      stories, editions and polls from D1; invalid ones are skipped
app/shared/request.server.ts      same-site form check, form fields, random tokens
app/shared/cookies.server.ts      cookies for this host only
app/shared/korea-day.ts           today's date in Korea
app/shared/public-origin.ts       the one public address
app/shared/https.server.ts        plain http visits move to https
app/shared/stored-files.server.ts PDFs and large files from R2, with byte ranges
app/shared/fields.ts              field checks shared by parsers
app/features/publication/
  components/                     front page, stories, editions, full-window reader
  content/editions.ts             permanent archive catalog
  data/queries.server.ts          stories + new editions from D1, merged with the archive
  data/story-body.server.ts       the allowlist all story HTML passes through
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
  components/poll-panel.tsx       current/past polls, archive, vote and results
app/features/editor/
  model/forms.ts                  submitted forms to fields, what publishing needs, closed polls
  model/address.ts                titles to web addresses
  data/content.server.ts          saving, conflicts, deletion, history, new addresses
  data/save.server.ts             one form submission from start to finish
  data/people.server.ts           editors, one-time links and sessions
  data/session.server.ts          the editor's cookie; the check every route makes
  data/uploads.server.ts          files into R2
  data/upload-file.ts             browser: shrinks photos and sends files with progress
  data/word-file.ts               browser: Word files to HTML
  components/story-editor.client  the text editor (Tiptap), left out of the server build
app/features/sudoku/
  model/puzzle.ts                 the day's puzzle, built from the date
  model/rating.ts                 solves like a person and estimates the time
  model/game.ts                   moves, notes, undo, mistakes and streaks
  data/saved-game.ts              progress and streak in this browser
  components/board-effects.ts     the animations over the board
  components/                     full-screen board, result and front page card
app/entry.server.tsx              streams HTML with web streams, as Workers require
workers/app.ts                    Worker entry: R2 files, then React Router
wrangler.jsonc                    Worker name, D1 and R2 bindings
migrations/                       D1 schema
app/styles/                       palette, layouts and poll styles
public/herald/                    permanent archive and artwork
scripts/run.mjs                   dev/build/preview with local D1 and R2
scripts/seed.mjs                  local only: fills D1 and R2 with a sample newspaper
scripts/invite.mjs                the first editor's link
test/                             Vitest unit tests and the sample newspaper
e2e/newspaper.spec.ts             public HTML, PDF, mobile, layout, voting and 404 flows
e2e/editor.spec.ts                sign-in, writing, uploads, conflicts, history, phones
e2e/sudoku.spec.ts                solving, saving, pausing and fitting the screen
```

Request → Cloudflare serves a deployed file if one matches → otherwise the Worker: R2 for
`/herald/` and `/media/`, else SSR route → D1 → HTML + metadata → optional hydration.

## Content

The D1 table `content` holds one row per item: its kind, its URL id, and its fields as JSON.

| Kind       | Id                   | Fields                                                                                     |
| ---------- | -------------------- | ------------------------------------------------------------------------------------------ |
| `stories`  | from the first title | title, category (Feature/News/Editorial/misc), deck, date, image, credit, body, pdf, draft |
| `editions` | `edition-<number>`   | number, title, season, cover, pdf, pages                                                   |
| `polls`    | from the question    | question, date, options (2–6), closes_at (KST `YYYY-MM-DD HH:mm`), closed, draft           |

The fields are checked in code rather than as columns, because the same parsers must judge a form
before it is saved and a row before it is shown. `version` goes up with each save; a save names the
version it was opened at and changes nothing if that is no longer the current one. The row and its
`history` entry are written in one transaction. `history` keeps the full fields of every save and
deletion, which is also what stops an old address from being given out again.

Story text is HTML from the editor. `cleanStoryHtml` keeps an allowlist of formatting tags and drops
scripts, embeds, styles and unsafe links, both before storing and before showing. A photo is a
`<figure>` with an optional caption. The front page reads stories without their text.

Word files are converted by the editor's browser, so the server never sees the original with its
comments and author names. Headings, lists, links, tables and pictures carry over. A line in Word's
Title style is left out, and a Caption paragraph becomes the caption of the picture above it.

## Editors

`/editor/sign-in#<token>` is a one-time link: 256 random bits after the `#`, where servers, logs and
link previews do not see them. The page only shows a button; pressing it posts the token, and
deleting the invitation row is what claims it, so a link cannot work twice. The answer is an
HttpOnly, SameSite=Lax `herald-editor` cookie (`__Host-` prefixed over HTTPS). D1 stores SHA-256
hashes only. KakaoTalk opens links in its own browser, which would keep the session to itself, so
the page offers to move to the real one.

Every editor loader and action checks the session, every form passes the same-site check, and
editor pages refuse to be framed. `npm run invite -- "Name"` writes the first invitation with
Wrangler, for someone with access to the Cloudflare account; it is also the way back in if nobody
can sign in.

## Media

Editors' files stream from the browser through `/editor/upload` into R2 at `/media/<random>/<name>`,
up to 95 MB for a PDF (Cloudflare refuses requests over 100 MB) and 20 MB for a picture. Pictures are
first redrawn in the browser at 2,400 pixels or less as WebP, which makes phone photos small and
removes their location. An address is never reused, so readers' browsers may keep the file for good.
Files stay in R2 when a story stops using them; nothing cleans them up yet.

The archive PDFs are in this repository but not in the deployment: Cloudflare does not serve parts of
a site file, which PDF viewers use to open a long document quickly. The build leaves them out and the
Worker serves them from R2 at the same address. `.github/workflows/sync-archive-to-r2.yml` copies
them to the bucket; object keys equal site paths without the leading slash. R2 credentials live only
in that workflow's secrets.

The D1 database `herald-votes` (binding `DB`; named before it held anything but votes) and the bucket
`herald-kmla` are in the Cloudflare account that owns `kmla.online`.

## Polls

The first vote sets an HttpOnly, SameSite=Lax `herald-voter` cookie (`__Host-` prefixed over HTTPS)
holding 256 random bits; only its SHA-256 is stored. Totals reach the browser only after that
browser voted or the poll closed. A poll closes at `closes_at` (stored as UTC) or when an editor
sets `closed`. The vote handler checks the deadline itself, so no timer or job is the boundary.
Choice text identifies stored votes, which the poll form warns editors about.

Votes post to the front page's own action, so voting works without JavaScript and adds no URL.
Every vote form passes the same-site check. Votes are rows in D1 keyed by voter and poll, so one
browser has one choice per poll. A second table keeps running totals, updated in the same
transaction: D1 bills by rows read, and pages would otherwise read every vote ever cast.

## Daily sudoku

The server only names the Korean day; the browser builds the puzzle from it in a few milliseconds.
The generator fills a grid, empties opposite squares in pairs, and after each pair solves the rest
the way a person would: numbers with one place left in a box or line, squares with one number left,
and steps that only rule numbers out. At most one step may need more than looking through a box. Finishing that way also proves there is exactly
one solution. It stops at 36–44 printed numbers and an estimated 4:15–5:45.

The estimate adds up how long each step takes to spot, less when several are on offer. Its numbers
(`secondsToSpot` in `rating.ts`) are scaled to one reader's times on two puzzles, about 13 minutes
each, so they are still rough: as more real times come in, change them there. Changing them also
changes the puzzle that is out that day, so do as `alreadyOut` in `puzzle.ts` did.

`momentOf` in `game.ts` decides what a move is worth showing, and `board-effects.ts` draws it with the
browser's own animations on a click-through layer over the board. The game below is already up to
date, so effects never delay a move, the result or a save. The pieces remove themselves, and nothing
plays again when a finished game is reopened.

## Local commands

- `npm run dev`: development server on `http://127.0.0.1:5174`.
- `npm run build`: `build/client` and `build/server`. `npm start`: the built Worker on port 4174.
- Both servers run Cloudflare's local Workers runtime with D1 and R2 kept in ignored `.wrangler/`;
  no account is needed. The first `npm start` copies the archive PDFs into local R2 (about 15 s).
- `npm run check`: types, lint, formatting and unit tests. `npm run e2e`: builds and serves the
  real output with the sample newspaper in `test/fixtures/`; `E2E_BASE_URL` targets a running server instead.
- Settings go in `.env.local` (template `.env.example`): `HERALD_STATE_DIR`,
  `HERALD_SAMPLE`. Neither is required, and neither affects the deployed site.
- `npm run invite -- "Name" --local` prints a link into the local editor.
- `react-router` and `@react-router/dev` are pinned to one version; upgrade them together.
- `@cloudflare/vite-plugin` stays on 1.x: 2.x drops `wrangler.jsonc` for a new configuration file.

## Remaining work after launch

- Make the first editor's link with `npm run invite` and invite the other editors from `/editor`.
- Compare real CPU time with the plan's limit.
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

New semester editions normally come through the editor. To add an older issue to the archive:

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

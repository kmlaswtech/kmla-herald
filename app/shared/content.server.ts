// Workers have no disk, so content is bundled at build time and every save rebuilds the
// site. `@content` is `content/`, or `HERALD_CONTENT_DIR` (see vite.config.ts).
const collections = {
  articles: import.meta.glob<string>("@content/articles/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  editions: import.meta.glob<string>("@content/editions/*.{yml,yaml}", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  polls: import.meta.glob<string>("@content/polls/*.{yml,yaml}", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
};

// Uploaded Word files, converted by `scripts/word-files.ts` before the build.
const wordFiles = new Map(
  Object.entries(
    import.meta.glob<string>("/.generated/word/**/*.html", {
      query: "?raw",
      import: "default",
      eager: true,
    }),
  ).map(([path, html]) => [
    path
      .replace(/^.*\/\.generated\/word\//, "/media/")
      .replace(/\.html$/, "")
      .normalize("NFC"),
    html,
  ]),
);

/** The unsanitized HTML of an uploaded Word file, by its `/media/...` address. */
export function readWordFile(address: string) {
  let path = address;
  try {
    path = decodeURI(address);
  } catch {
    // A literal % in the file name.
  }
  const html = wordFiles.get(path.normalize("NFC"));
  if (html === undefined) throw new Error(`cannot read Word file ${address}`);
  return html;
}

export interface ContentEntry {
  /** File name without its extension; it becomes the item's URL id. */
  stem: string;
  file: string;
  text: string;
}

/** Every content file in a collection folder; a missing folder is empty. */
export function readCollection(
  folder: keyof typeof collections,
): ContentEntry[] {
  return Object.entries(collections[folder]).map(([path, text]) => {
    const name = path.slice(path.lastIndexOf("/") + 1);
    return {
      stem: name.slice(0, name.lastIndexOf(".")),
      file: `${folder}/${name}`,
      text,
    };
  });
}

/**
 * Parses each entry, logging and skipping files that do not validate, so one bad save in
 * Pages CMS cannot take the whole newspaper down. `null` results (drafts) are dropped too.
 */
export function parseEach<T>(
  entries: ContentEntry[],
  parseEntry: (entry: ContentEntry) => T | null,
): T[] {
  return entries.flatMap((entry) => {
    try {
      const item = parseEntry(entry);
      return item === null ? [] : [item];
    } catch (error) {
      console.error(
        `Skipping ${entry.file}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  });
}

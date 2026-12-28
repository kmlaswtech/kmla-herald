import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import mammoth from "mammoth";

/** Picture formats browsers can show; Word's own drawing formats are left out. */
const pictureTypes = new Map([
  ["image/jpeg", "jpeg"],
  ["image/png", "png"],
  ["image/gif", "gif"],
  ["image/webp", "webp"],
]);

const styleMap = [
  // The story form already has the title.
  "p[style-name='Title'] => !",
  "p[style-name='Heading 1'] => h2:fresh",
  "p[style-name='Heading 2'] => h3:fresh",
  "p[style-name='Heading 3'] => h4:fresh",
  "p[style-name='Quote'] => blockquote > p:fresh",
  "p[style-name='Intense Quote'] => blockquote > p:fresh",
  "p[style-name='Caption'] => figcaption:fresh",
  "u => u",
];

/** A `.docx` as HTML plus its pictures. The site sanitizes the HTML before showing it. */
export async function convertWordFile(
  file: Buffer,
  pictureUrl: (name: string) => string,
) {
  const images: { name: string; data: Uint8Array }[] = [];
  const { value } = await mammoth.convertToHtml(
    { buffer: file },
    {
      styleMap,
      convertImage: mammoth.images.imgElement(async (image) => {
        const extension = pictureTypes.get(image.contentType);
        if (!extension) return { src: "" };
        const name = `${images.length + 1}.${extension}`;
        // Reserve the number before reading, so pictures keep their order.
        const entry = { name, data: new Uint8Array() as Uint8Array };
        images.push(entry);
        entry.data = await image.readAsBuffer();
        return { src: pictureUrl(name) };
      }),
    },
  );
  const html = value
    .replace(/<img[^>]* src=""[^>]*>/g, "")
    // A picture on its own line is a figure, and a caption belongs to the one above it.
    .replace(/<p>((?:<img[^>]*>)+)<\/p>/g, (_, pictures: string) =>
      pictures.replace(/<img[^>]*>/g, "<figure>$&</figure>"),
    )
    .replace(
      /<\/figure><figcaption>([\s\S]*?)<\/figcaption>/g,
      "<figcaption>$1</figcaption></figure>",
    );
  return { html, images };
}

/**
 * Converts every uploaded Word file before a build, because Workers cannot. Text goes to
 * `textFolder` for the server; pictures go to `pictureFolder`, served at `/media/word/`.
 * A file that cannot be read is skipped, which hides only its story.
 */
export async function stageWordFiles(
  mediaFolder: string,
  textFolder: string,
  pictureFolder: string,
) {
  await rm(textFolder, { recursive: true, force: true });
  await mkdir(textFolder, { recursive: true });
  const entries = await readdir(mediaFolder, {
    recursive: true,
    withFileTypes: true,
  }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isFile() || !/\.docx$/i.test(entry.name)) continue;
    const source = join(entry.parentPath, entry.name);
    const file = await readFile(source);
    const id = createHash("sha256").update(file).digest("hex").slice(0, 16);
    try {
      const { html, images } = await convertWordFile(
        file,
        (name) => `/media/word/${id}/${name}`,
      );
      const target = join(textFolder, `${relative(mediaFolder, source)}.html`);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, html);
      if (images.length) {
        await mkdir(join(pictureFolder, id), { recursive: true });
        for (const image of images) {
          await writeFile(join(pictureFolder, id, image.name), image.data);
        }
      }
    } catch (error) {
      console.error(
        `Skipping Word file ${entry.name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

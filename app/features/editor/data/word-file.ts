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

/**
 * A `.docx` as HTML for the story editor. This runs in the editor's browser: only the text and
 * pictures leave it, never the original file with its comments and author names.
 */
export async function convertWordFile(
  file: Parameters<typeof mammoth.convertToHtml>[0],
  /** Stores a picture and returns its address. */
  storePicture: (picture: File) => Promise<string>,
) {
  let pictures = 0;
  const { value } = await mammoth.convertToHtml(file, {
    styleMap,
    convertImage: mammoth.images.imgElement(async (image) => {
      const extension = pictureTypes.get(image.contentType);
      if (!extension) return { src: "" };
      const name = `${++pictures}.${extension}`;
      const data = await image.readAsArrayBuffer();
      return {
        src: await storePicture(
          new File([data], name, { type: image.contentType }),
        ),
      };
    }),
  });
  return (
    value
      .replace(/<img[^>]* src=""[^>]*>/g, "")
      // A picture on its own line is a figure, and a caption belongs to the one above it.
      .replace(/<p>((?:<img[^>]*>)+)<\/p>/g, (_, images: string) =>
        images.replace(/<img[^>]*>/g, "<figure>$&</figure>"),
      )
      .replace(
        /<\/figure><figcaption>([\s\S]*?)<\/figcaption>/g,
        "<figcaption>$1</figcaption></figure>",
      )
  );
}

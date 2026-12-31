import { Node } from "@tiptap/core";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TableKit } from "@tiptap/extension-table";
import {
  EditorContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  useEditorState,
  type Editor,
  type NodeViewProps,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useRef, useState } from "react";
import { uploadFile } from "../data/upload-file";

interface PhotoAttributes {
  src: string;
  alt: string;
  caption: string;
}

function readPhoto(image: Element | null, caption = "") {
  const src = image?.getAttribute("src");
  // Pictures pasted from other sites would break when those sites change.
  if (!src?.startsWith("/media/")) return false;
  const alt = image?.getAttribute("alt") ?? "";
  return { src, caption, alt: alt === caption ? "" : alt };
}

/** A photo with its caption, saved as a <figure>. */
const Photo = Node.create({
  name: "photo",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    src: { default: "" },
    alt: { default: "" },
    caption: { default: "" },
  }),
  parseHTML: () => [
    {
      tag: "figure",
      getAttrs: (figure) =>
        readPhoto(
          figure.querySelector("img"),
          figure.querySelector("figcaption")?.textContent.trim(),
        ),
    },
    { tag: "img", getAttrs: (image) => readPhoto(image) },
  ],
  renderHTML({ node }) {
    const { src, alt, caption } = node.attrs as PhotoAttributes;
    const image = ["img", { src, alt: alt || caption }];
    return caption
      ? ["figure", {}, image, ["figcaption", {}, caption]]
      : ["figure", {}, image];
  },
  addNodeView: () => ReactNodeViewRenderer(PhotoView),
});

function PhotoView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const { src, alt, caption } = node.attrs as PhotoAttributes;
  return (
    <NodeViewWrapper as="figure" className="photo-block">
      <img src={src} alt={alt || caption} data-drag-handle />
      <div className="photo-tools" contentEditable={false}>
        <input
          type="text"
          value={caption}
          placeholder="Caption (optional)"
          aria-label="Photo caption"
          onChange={(event) =>
            updateAttributes({ caption: event.target.value })
          }
        />
        <button type="button" className="plain-button" onClick={deleteNode}>
          Remove photo
        </button>
      </div>
    </NodeViewWrapper>
  );
}

export interface StoryEditorProps {
  initialHtml: string;
  onChange: (html: string) => void;
  onError: (message: string) => void;
  /** Runs work the form must wait for, such as an upload. */
  track: <T>(work: Promise<T>) => Promise<T>;
}

export function StoryEditor({
  initialHtml,
  onChange,
  onError,
  track,
}: StoryEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, defaultProtocol: "https" },
      }),
      Subscript,
      Superscript,
      TableKit.configure({ table: { resizable: false } }),
      Photo,
    ],
    content: initialHtml,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "article-body story-text",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Story text",
      },
      handlePaste: (_, event) => {
        const data = event.clipboardData;
        // Text copied from Word also carries a picture of itself.
        if (data?.types.includes("text/html")) return false;
        return addPhotos(data?.files);
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const at = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        return addPhotos(event.dataTransfer?.files, at?.pos);
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  });

  function addPhotos(files?: FileList | null, at?: number) {
    const photos = [...(files ?? [])].filter((file) =>
      file.type.startsWith("image/"),
    );
    if (!photos.length) return false;
    void track(
      Promise.all(photos.map((photo) => uploadFile(photo))).then(
        (addresses) => {
          const content = addresses.map((src) => ({
            type: "photo",
            attrs: { src },
          }));
          if (at === undefined)
            editor?.chain().focus().insertContent(content).run();
          else editor?.chain().focus().insertContentAt(at, content).run();
        },
        (error: Error) => onError(error.message),
      ),
    );
    return true;
  }

  async function addWordFile(file: File) {
    try {
      const { convertWordFile } = await import("../data/word-file");
      const html = await convertWordFile(
        { arrayBuffer: await file.arrayBuffer() },
        (picture) => uploadFile(picture),
      );
      if (!editor) return;
      if (editor.isEmpty)
        editor.commands.setContent(html, { emitUpdate: true });
      else editor.chain().focus("end").insertContent(html).run();
    } catch (error) {
      onError(
        /upload|picture/i.test((error as Error).message)
          ? (error as Error).message
          : "This Word file could not be read. Save it as .docx and try again.",
      );
    }
  }

  if (!editor) return <div className="story-text-box" aria-busy="true" />;
  return (
    <div className="story-text-box">
      <Toolbar
        editor={editor}
        onPhotos={addPhotos}
        onWordFile={(file) => void track(addWordFile(file))}
      />
      <EditorContent editor={editor} />
    </div>
  );
}

/** The button that opens the link row was just pressed, so focus belongs in it. */
const focusInput = (input: HTMLInputElement | null) => input?.focus();

function Toolbar({
  editor,
  onPhotos,
  onWordFile,
}: {
  editor: Editor;
  onPhotos: (files: FileList | null) => void;
  onWordFile: (file: File) => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const wordInput = useRef<HTMLInputElement>(null);
  const on = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      underline: current.isActive("underline"),
      strike: current.isActive("strike"),
      heading: current.isActive("heading", { level: 2 }),
      subheading: current.isActive("heading", { level: 3 }),
      bullets: current.isActive("bulletList"),
      numbers: current.isActive("orderedList"),
      quote: current.isActive("blockquote"),
      link: current.isActive("link"),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();

  const applyLink = () => {
    const typed = link?.trim() ?? "";
    setLink(null);
    if (!typed) {
      run().extendMarkRange("link").unsetLink().run();
      return;
    }
    const href = /^(https?:|mailto:|\/)/i.test(typed)
      ? typed
      : typed.includes("@") && !typed.includes("/")
        ? `mailto:${typed}`
        : `https://${typed}`;
    if (editor.state.selection.empty && !on.link) {
      run()
        .insertContent({
          type: "text",
          text: typed,
          marks: [{ type: "link", attrs: { href } }],
        })
        .run();
    } else run().extendMarkRange("link").setLink({ href }).run();
  };

  return (
    <div className="story-toolbar">
      <div role="toolbar" aria-label="Formatting">
        <Tool
          label="Bold"
          pressed={on.bold}
          onPress={() => run().toggleBold().run()}
        >
          <b>B</b>
        </Tool>
        <Tool
          label="Italic"
          pressed={on.italic}
          onPress={() => run().toggleItalic().run()}
        >
          <i>I</i>
        </Tool>
        <Tool
          label="Underline"
          pressed={on.underline}
          onPress={() => run().toggleUnderline().run()}
        >
          <u>U</u>
        </Tool>
        <Tool
          label="Strikethrough"
          pressed={on.strike}
          onPress={() => run().toggleStrike().run()}
        >
          <s>S</s>
        </Tool>
        <Tool
          label="Heading"
          pressed={on.heading}
          onPress={() => run().toggleHeading({ level: 2 }).run()}
        >
          Heading
        </Tool>
        <Tool
          label="Small heading"
          pressed={on.subheading}
          onPress={() => run().toggleHeading({ level: 3 }).run()}
        >
          Small heading
        </Tool>
        <Tool
          label="Bulleted list"
          pressed={on.bullets}
          onPress={() => run().toggleBulletList().run()}
        >
          • List
        </Tool>
        <Tool
          label="Numbered list"
          pressed={on.numbers}
          onPress={() => run().toggleOrderedList().run()}
        >
          1. List
        </Tool>
        <Tool
          label="Quote"
          pressed={on.quote}
          onPress={() => run().toggleBlockquote().run()}
        >
          Quote
        </Tool>
        <Tool
          label="Link"
          pressed={on.link}
          onPress={() =>
            setLink(
              link === null
                ? ((editor.getAttributes("link").href as string | undefined) ??
                    "")
                : null,
            )
          }
        >
          Link
        </Tool>
        <Tool label="Add photos" onPress={() => photoInput.current?.click()}>
          Photo
        </Tool>
        <Tool
          label="Import a Word file"
          onPress={() => wordInput.current?.click()}
        >
          Word file
        </Tool>
        <Tool
          label="Undo"
          disabled={!on.canUndo}
          onPress={() => run().undo().run()}
        >
          ↶
        </Tool>
        <Tool
          label="Redo"
          disabled={!on.canRedo}
          onPress={() => run().redo().run()}
        >
          ↷
        </Tool>
      </div>
      {link !== null && (
        <div className="link-row">
          <input
            ref={focusInput}
            type="text"
            inputMode="url"
            aria-label="Link address"
            placeholder="https://"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              } else if (event.key === "Escape") setLink(null);
            }}
          />
          <button type="button" className="plain-button" onClick={applyLink}>
            {link.trim() || !on.link ? "Add link" : "Remove link"}
          </button>
        </div>
      )}
      <input
        ref={photoInput}
        type="file"
        hidden
        multiple
        accept="image/*"
        aria-label="Photos"
        onChange={(event) => {
          onPhotos(event.target.files);
          event.target.value = "";
        }}
      />
      <input
        ref={wordInput}
        type="file"
        hidden
        accept=".docx"
        aria-label="Word file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onWordFile(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}

function Tool({
  label,
  pressed,
  disabled,
  onPress,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="tool"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      // Keeps the selection in the text.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
    >
      {children}
    </button>
  );
}

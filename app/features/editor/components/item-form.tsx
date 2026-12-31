import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Form, Link, useBlocker, useNavigation } from "react-router";
import type { ContentKind } from "../../../shared/content.server";
import type { Fields } from "../../../shared/fields";
import { heraldCategories } from "../../publication/model/types";
import type { SaveOutcome } from "../data/save.server";
import { formatMoment, kindLabels } from "../model/labels";
import { FileField } from "./file-field";

// The text editor is large and works only in a browser, so it is left out of the server.
const StoryEditor = lazy(async () => ({
  default: (await import("./story-editor.client")).StoryEditor,
}));

const text = (fields: Fields, name: string) => {
  const value = fields[name];
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
};

export interface ItemFormProps {
  kind: ContentKind;
  /** Null while the item is new. */
  id: string | null;
  fields: Fields;
  /** The stored version these fields came from; 0 if the item is not stored. */
  version: number;
  updated: { by: string; at: number } | null;
  /** The fields come from the history, not from the current item. */
  restoring: boolean;
  /** A poll's choices cannot be reworded without losing their votes. */
  hasVotes: boolean;
  outcome?: SaveOutcome;
}

export function ItemForm({
  kind,
  id,
  fields,
  version: openedVersion,
  updated,
  restoring,
  hasVotes,
  outcome,
}: ItemFormProps) {
  const { one } = kindLabels[kind];
  const saving = useNavigation().state !== "idle";
  const [version, setVersion] = useState(openedVersion);
  const [handled, setHandled] = useState(outcome);
  const [replacing, setReplacing] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [problem, setProblem] = useState("");
  const [changed, setChanged] = useState(restoring);
  if (outcome !== handled) {
    // A new answer from the server.
    setHandled(outcome);
    setReplacing(false);
    setProblem("");
    setChanged(outcome?.status !== "saved");
    if (outcome?.status === "saved") setVersion(outcome.version);
  }

  const leaving = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      changed &&
      !leaving.current &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!saving) leaving.current = false;
  }, [saving]);
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const touch = () => setChanged(true);
  async function track<T>(work: Promise<T>) {
    setUploads((count) => count + 1);
    try {
      return await work;
    } finally {
      setUploads((count) => count - 1);
    }
  }

  const stored = version > 0;
  const live = stored && (kind === "editions" || fields.draft !== true);
  const busy = saving || uploads > 0;
  const shared = { fields, touch, track, setProblem };
  return (
    <Form
      method="post"
      className="item-form"
      onChange={touch}
      onKeyDown={(event) => {
        // Enter in a one-line field must not publish anything.
        const target = event.target as HTMLElement;
        if (event.key === "Enter" && target instanceof HTMLInputElement)
          event.preventDefault();
      }}
      onSubmit={() => {
        leaving.current = true;
      }}
    >
      <header className="item-heading">
        <div>
          <Link className="text-link" to={`/editor/${kind}`}>
            ← {kindLabels[kind].many}
          </Link>
          <h1>{id ? `Edit ${one}` : `New ${one}`}</h1>
          {updated && (
            <p className="small-note">
              {live ? "On the site" : "Draft"} · saved by {updated.by},{" "}
              {formatMoment(updated.at)}
            </p>
          )}
        </div>
        <div className="item-actions">
          {id && stored && kind === "stories" && (
            <a
              className="button"
              href={`/articles/${id}`}
              target="_blank"
              rel="noreferrer"
            >
              {live ? "View story ↗" : "Preview draft ↗"}
            </a>
          )}
          {kind !== "editions" && (
            <button
              className="button"
              name="draft"
              value="true"
              formNoValidate
              disabled={busy}
              onClick={(event) => {
                if (live && !window.confirm(`Take this ${one} off the site?`))
                  event.preventDefault();
              }}
            >
              {live ? "Unpublish" : "Save draft"}
            </button>
          )}
          <button
            className="button primary"
            name="draft"
            value="false"
            disabled={busy}
          >
            {saving ? "Saving…" : live ? "Save changes" : "Publish"}
          </button>
        </div>
      </header>

      <div className="item-messages" aria-live="polite">
        {uploads > 0 && <p className="notice">Uploading…</p>}
        {restoring && !outcome && (
          <p className="notice">
            This is an earlier version. Save it to bring it back.
          </p>
        )}
        {outcome?.status === "saved" && !changed && (
          <p className="notice">Saved.</p>
        )}
        {(problem || outcome?.status === "invalid") && (
          <p className="notice form-error">
            {problem || (outcome?.status === "invalid" && outcome.message)}
          </p>
        )}
        {outcome?.status === "conflict" && (
          <div className="notice form-error">
            <p>
              {outcome.by} saved this {one} after you opened it (
              {formatMoment(outcome.at)}). Your version has not been saved.
            </p>
            {replacing ? (
              <p>
                Save again to replace theirs with yours. Theirs stays in the
                history.
              </p>
            ) : (
              <p className="notice-actions">
                <a
                  className="button"
                  href={`/editor/${kind}/${id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  See theirs ↗
                </a>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setVersion(outcome.version);
                    setReplacing(true);
                  }}
                >
                  Use mine
                </button>
              </p>
            )}
          </div>
        )}
        {blocker.state === "blocked" && (
          <div className="notice form-error" role="alert">
            <p>Your changes are not saved.</p>
            <p className="notice-actions">
              <button type="button" className="button" onClick={blocker.reset}>
                Keep editing
              </button>
              <button
                type="button"
                className="button"
                onClick={blocker.proceed}
              >
                Leave without saving
              </button>
            </p>
          </div>
        )}
      </div>

      <input type="hidden" name="version" value={version} />
      {kind === "stories" && <StoryFields {...shared} />}
      {kind === "editions" && <EditionFields {...shared} isNew={!id} />}
      {kind === "polls" && (
        <PollFields {...shared} live={live} hasVotes={hasVotes} />
      )}

      {stored && (
        <button
          className="plain-button delete-button"
          name="intent"
          value="delete"
          formNoValidate
          disabled={busy}
          onClick={(event) => {
            if (
              !window.confirm(
                `Delete this ${one}? It can be brought back from the history.`,
              )
            )
              event.preventDefault();
          }}
        >
          Delete this {one}
        </button>
      )}
    </Form>
  );
}

interface FieldsProps {
  fields: Fields;
  touch: () => void;
  track: <T>(work: Promise<T>) => Promise<T>;
  setProblem: (message: string) => void;
}

function TextField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="field-hint">{hint}</p>}
      {children(id)}
    </div>
  );
}

function StoryFields({ fields, touch, track, setProblem }: FieldsProps) {
  const [initialBody] = useState(text(fields, "body"));
  const [body, setBody] = useState(initialBody);
  const placeholder = <div className="story-text-box" aria-busy="true" />;
  // The editor exists only in the browser, after the page has loaded there.
  const loaded = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  return (
    <div className="story-fields">
      <div className="story-main">
        <TextField label="Headline">
          {(id) => (
            <input
              id={id}
              className="headline-input"
              type="text"
              name="title"
              required
              maxLength={200}
              defaultValue={text(fields, "title")}
            />
          )}
        </TextField>
        {/* Not `defaultValue`: React would put the first text back whenever it draws the form. */}
        <input type="hidden" name="body" value={body} />
        {loaded ? (
          <Suspense fallback={placeholder}>
            <StoryEditor
              initialHtml={initialBody}
              onChange={(html) => {
                setBody(html);
                touch();
              }}
              onError={setProblem}
              track={track}
            />
          </Suspense>
        ) : (
          placeholder
        )}
      </div>
      <div className="story-side">
        <TextField label="Section">
          {(id) => (
            <select
              id={id}
              name="category"
              defaultValue={text(fields, "category") || heraldCategories[0]}
            >
              {heraldCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          )}
        </TextField>
        <TextField
          label="Summary"
          hint="One or two sentences for the front page."
        >
          {(id) => (
            <textarea
              id={id}
              name="deck"
              rows={4}
              required
              maxLength={600}
              defaultValue={text(fields, "deck")}
            />
          )}
        </TextField>
        <FileField
          name="image"
          label="Cover photo"
          kind="picture"
          initial={text(fields, "image")}
          track={track}
          onChange={touch}
        />
        <TextField label="Photo caption or credit">
          {(id) => (
            <input
              id={id}
              type="text"
              name="credit"
              maxLength={300}
              defaultValue={text(fields, "credit")}
            />
          )}
        </TextField>
        <TextField label="Publication date">
          {(id) => (
            <input
              id={id}
              type="date"
              name="date"
              required
              defaultValue={text(fields, "date")}
            />
          )}
        </TextField>
        <FileField
          name="pdf"
          label="PDF (optional)"
          hint="Shown page by page, below any text."
          kind="pdf"
          initial={text(fields, "pdf")}
          track={track}
          onChange={touch}
        />
      </div>
    </div>
  );
}

function EditionFields({
  fields,
  touch,
  track,
  isNew,
}: FieldsProps & { isNew: boolean }) {
  return (
    <div className="simple-fields">
      <TextField
        label="Edition number"
        hint={
          isNew
            ? "Editions up to 72 are in the permanent archive."
            : "The number is part of the address and cannot change."
        }
      >
        {(id) => (
          <input
            id={id}
            type="number"
            name="number"
            min={1}
            required
            readOnly={!isNew}
            defaultValue={text(fields, "number")}
          />
        )}
      </TextField>
      <TextField label="Title">
        {(id) => (
          <input
            id={id}
            type="text"
            name="title"
            required
            defaultValue={text(fields, "title")}
          />
        )}
      </TextField>
      <TextField label="Season or month" hint="For example, March 2027.">
        {(id) => (
          <input
            id={id}
            type="text"
            name="season"
            required
            defaultValue={text(fields, "season")}
          />
        )}
      </TextField>
      <FileField
        name="pdf"
        label="Edition PDF"
        hint="Up to 95 MB."
        kind="pdf"
        initial={text(fields, "pdf")}
        track={track}
        onChange={touch}
      />
      <FileField
        name="cover"
        label="Cover image"
        kind="picture"
        initial={text(fields, "cover")}
        track={track}
        onChange={touch}
      />
      <TextField label="Page count (optional)">
        {(id) => (
          <input
            id={id}
            type="number"
            name="pages"
            min={1}
            defaultValue={text(fields, "pages")}
          />
        )}
      </TextField>
    </div>
  );
}

function PollFields({
  fields,
  touch,
  live,
  hasVotes,
}: FieldsProps & { live: boolean; hasVotes: boolean }) {
  const [options, setOptions] = useState(() => {
    const saved = Array.isArray(fields.options)
      ? fields.options.map(String)
      : [];
    while (saved.length < 2) saved.push("");
    return saved.map((label, key) => ({ key, label }));
  });
  const nextKey = useRef(options.length);
  return (
    <div className="simple-fields">
      <TextField label="Question">
        {(id) => (
          <input
            id={id}
            type="text"
            name="question"
            required
            maxLength={200}
            defaultValue={text(fields, "question")}
          />
        )}
      </TextField>
      <fieldset className="field choices">
        <legend>Choices</legend>
        {hasVotes && (
          <p className="field-hint">
            People have voted. Changing a choice’s words drops its votes.
          </p>
        )}
        {options.map((option, index) => (
          <div className="choice-row" key={option.key}>
            <input
              type="text"
              name="option"
              aria-label={`Choice ${index + 1}`}
              required
              maxLength={120}
              defaultValue={option.label}
            />
            {options.length > 2 && (
              <button
                type="button"
                className="plain-button"
                aria-label={`Remove choice ${index + 1}`}
                onClick={() => {
                  setOptions(options.filter((item) => item !== option));
                  touch();
                }}
              >
                Remove
              </button>
            )}
          </div>
        ))}
        {options.length < 6 && (
          <button
            type="button"
            className="plain-button"
            onClick={() =>
              setOptions([...options, { key: nextKey.current++, label: "" }])
            }
          >
            Add a choice
          </button>
        )}
      </fieldset>
      <TextField label="Posted on">
        {(id) => (
          <input
            id={id}
            type="date"
            name="date"
            required
            defaultValue={text(fields, "date")}
          />
        )}
      </TextField>
      <TextField label="Closes at (optional)" hint="Korea time.">
        {(id) => (
          <input
            id={id}
            type="datetime-local"
            name="closes_at"
            defaultValue={text(fields, "closes_at").replace(" ", "T")}
          />
        )}
      </TextField>
      {fields.closed === true ? (
        <>
          <input type="hidden" name="closed" value="true" />
          <p className="field-hint">
            This poll is closed. A closed poll never reopens.
          </p>
        </>
      ) : (
        live && (
          <label className="check-row">
            <input type="checkbox" name="closed" value="true" />
            <span>Close this poll now. It cannot be reopened.</span>
          </label>
        )
      )}
    </div>
  );
}

import { useId, useState } from "react";
import { uploadFile } from "../data/upload-file";

/** Uploads one picture or PDF as soon as it is chosen; the form stores its address. */
export function FileField({
  name,
  label,
  hint,
  kind,
  initial,
  track,
  onChange,
}: {
  name: string;
  label: string;
  hint?: string;
  kind: "picture" | "pdf";
  initial: string;
  track: <T>(work: Promise<T>) => Promise<T>;
  onChange: () => void;
}) {
  const id = useId();
  const [address, setAddress] = useState(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function choose(file: File) {
    setError("");
    if (kind === "pdf" && !/\.pdf$/i.test(file.name)) {
      setError("Choose a PDF file.");
      return;
    }
    if (kind === "picture" && !file.type.startsWith("image/")) {
      setError("Choose a picture.");
      return;
    }
    setProgress(0);
    try {
      setAddress(await uploadFile(file, setProgress));
      onChange();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="field file-field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="field-hint">{hint}</p>}
      <input type="hidden" name={name} value={address} />
      {address &&
        (kind === "picture" ? (
          <img src={address} alt={`Current ${label.toLowerCase()}`} />
        ) : (
          <a href={address} target="_blank" rel="noreferrer">
            {decodeURIComponent(address.slice(address.lastIndexOf("/") + 1))} ↗
          </a>
        ))}
      <input
        id={id}
        type="file"
        accept={kind === "pdf" ? ".pdf" : "image/*"}
        disabled={progress !== null}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void track(choose(file));
        }}
      />
      {address && progress === null && (
        <button
          type="button"
          className="plain-button"
          onClick={() => {
            setAddress("");
            onChange();
          }}
        >
          Remove
        </button>
      )}
      {progress !== null && (
        <p role="status">Uploading… {Math.round(progress * 100)}%</p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

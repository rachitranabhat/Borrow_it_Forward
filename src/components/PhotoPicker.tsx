import { useId, useRef, useState } from "react";
import { api, errorMessage, photoUrl } from "../api.ts";
import { toUploadableJpeg } from "../lib/photo.ts";
import { Icon } from "./Icon.tsx";
import { Button } from "./ui.tsx";

/**
 * Choose or take one photo. On a phone the browser offers the camera and the
 * photo library; on a computer it opens the file chooser. The picture is
 * uploaded straight away and shown, so the person sees exactly what was saved.
 */
export function PhotoPicker({
  label,
  hint,
  photoId,
  onChange,
  onBusyChange,
}: {
  label: string;
  hint?: string;
  photoId: string | null;
  onChange: (photoId: string | null) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy(true);
    onBusyChange?.(true);
    try {
      let jpeg: Blob;
      try {
        jpeg = await toUploadableJpeg(file);
      } catch {
        throw new Error("That file isn't a photo this browser can read. Try another one.");
      }
      const { id } = await api.uploadPhoto(jpeg);
      onChange(id);
    } catch (caught) {
      setError(caught instanceof Error && !("status" in caught) ? caught.message : errorMessage(caught));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
      if (inputRef.current) inputRef.current.value = ""; // allow choosing the same file again
    }
  }

  return (
    <div className="field">
      <span className="label">
        {label}
        <span className="muted" style={{ fontWeight: 400 }}> (optional)</span>
      </span>
      <div className="photo-picker">
        <div className="thumb">
          {busy ? (
            <span className="spinner" role="status" aria-label="Adding photo" />
          ) : photoId ? (
            <img src={photoUrl(photoId)} alt="Chosen photo" />
          ) : (
            <Icon name="image" size={28} />
          )}
        </div>
        <div className="stack" style={{ gap: 4, alignItems: "flex-start" }}>
          <Button variant="secondary" icon="camera" busy={busy} onClick={() => inputRef.current?.click()} aria-describedby={hint ? hintId : undefined}>
            {photoId ? "Change photo" : "Add a photo"}
          </Button>
          {photoId && !busy ? (
            <Button variant="quiet" onClick={() => onChange(null)}>
              Remove photo
            </Button>
          ) : null}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void choose(event.target.files?.[0])}
      />
      {hint && !error ? (
        <span className="hint" id={hintId}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="error" role="alert">
          <Icon name="alert" size={16} />
          {error}
        </span>
      ) : null}
    </div>
  );
}

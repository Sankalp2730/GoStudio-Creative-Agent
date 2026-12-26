import { Box, Clapperboard, Download, FileDown, ImageOff, Pencil } from "lucide-react";
import { useState } from "react";
/** `<a download>` is ignored for files on another domain, so fetch it first and fall back to a new tab. */
async function save(frame) {
  const { url, type } = frame.media;
  try {
    const blob = await (await fetch(url)).blob();
    const ext = blob.type.split("/")[1]?.split(/[+;]/)[0].replace("jpeg", "jpg").replace("quicktime", "mov") || type;
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: `frame-${frame.n}.${ext}`,
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}
export function FrameActions({ frame, onUse }) {
  const [saving, setSaving] = useState(false);
  const { type } = frame.media;
  return (
    <div className="actions">
      {(type === "image" || type === "video") && (
        <button onClick={() => onUse(frame)}>
          <Pencil />
          Edit
        </button>
      )}
      {type === "image" && (
        <button onClick={() => onUse(frame, "Animate this into a short video: ")}>
          <Clapperboard />
          Animate
        </button>
      )}
      <button
        disabled={saving}
        onClick={() => {
          setSaving(true);
          void save(frame).finally(() => setSaving(false));
        }}
      >
        <Download />
        {saving ? "Saving" : "Download"}
      </button>
    </div>
  );
}
export function FrameCard({ frame, onUse, onZoom }) {
  const [broken, setBroken] = useState(false);
  const { type, url, poster } = frame.media;
  return (
    <figure className={`frame ${type}`}>
      <div className="frame-media">
        {broken ? (
          <p className="broken">
            <ImageOff />
            This preview has expired. Reload the page to refresh it.
          </p>
        ) : type === "image" ? (
          <button className="zoom" onClick={() => onZoom(frame)} aria-label={`Open frame ${frame.n} full size`}>
            <img src={url} alt={`Frame ${frame.n}`} onError={() => setBroken(true)} />
          </button>
        ) : type === "video" ? (
          <video
            src={url}
            poster={poster}
            controls
            playsInline
            loop
            preload="metadata"
            onError={() => setBroken(true)}
            aria-label={`Frame ${frame.n}, video`}
          />
        ) : type === "audio" ? (
          <audio src={url} controls onError={() => setBroken(true)} aria-label={`Frame ${frame.n}, audio`} />
        ) : (
          <p className="broken">
            {type === "3d" ? <Box /> : <FileDown />}
            {type === "3d" ? "3D model" : "File"} ready to download
          </p>
        )}
      </div>
      <figcaption>
        <span className="mark" aria-label={`Frame ${frame.n}`}>
          {frame.n}
        </span>
        <FrameActions frame={frame} onUse={onUse} />
      </figcaption>
    </figure>
  );
}

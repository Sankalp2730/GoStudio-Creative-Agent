import { ArrowUp, Link2, Loader2, Paperclip, Square, X } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { fromUrl, MAX_UPLOAD_BYTES } from "../../shared/media.js";
import { api } from "./api.js";
import { Chip } from "./Turn.jsx";
const SHAPES = [
  ["", "Any shape"],
  ["1:1", "Square 1:1"],
  ["16:9", "Wide 16:9"],
  ["9:16", "Tall 9:16"],
  ["4:3", "Landscape 4:3"],
  ["3:4", "Portrait 3:4"],
];
export function Composer({ ref, working, waiting, disabled, canStop, hasFrames, onStop, onSend }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState([]);
  const [aspect, setAspect] = useState("");
  const [mode, setMode] = useState("");
  const [review, setReview] = useState(false);
  const [link, setLink] = useState(null);
  const [error, setError] = useState("");
  const [dropping, setDropping] = useState(false);
  const [stopping, setStopping] = useState(false);
  const box = useRef(null);
  const file = useRef(null);
  useEffect(() => {
    const el = box.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    }
  }, [text]);
  useEffect(() => {
    if (!working) setStopping(false);
  }, [working]);
  const focus = () =>
    requestAnimationFrame(() => {
      const el = box.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });
  const add = (attachment) =>
    setItems((all) =>
      all.some(
        (i) =>
          i.attachment.kind === "frame" &&
          attachment.kind === "frame" &&
          i.attachment.artifactId === attachment.artifactId,
      )
        ? all
        : [...all, { key: crypto.randomUUID(), attachment }].slice(0, 8),
    );
  useImperativeHandle(ref, () => ({
    fill: (t) => {
      setText(t);
      focus();
    },
    attach: (a, t) => {
      add(a);
      if (t) setText((old) => old || t);
      focus();
    },
    pickFile: (t) => {
      if (t) setText((old) => old || t);
      file.current?.click();
    },
  }));
  const upload = (files) => {
    setError("");
    for (const f of files) {
      const kind = f.type.split("/")[0];
      if (kind !== "image" && kind !== "video" && kind !== "audio") {
        setError(`${f.name} isn't an image, video or audio file.`);
        continue;
      }
      if (f.size > MAX_UPLOAD_BYTES) {
        setError(`${f.name} is over the 90 MB limit.`);
        continue;
      }
      const key = crypto.randomUUID();
      const preview = URL.createObjectURL(f);
      setItems((all) =>
        [...all, { key, uploading: true, attachment: { kind, url: preview, name: f.name, mime: f.type } }].slice(0, 8),
      );
      api
        .upload(f)
        .then(
          (url) =>
            setItems((all) =>
              all.map((i) =>
                i.key === key ? { ...i, uploading: false, attachment: { kind, url, name: f.name, mime: f.type } } : i,
              ),
            ),
          (e) => setItems((all) => all.map((i) => (i.key === key ? { ...i, uploading: false, error: e.message } : i))),
        )
        .finally(() => URL.revokeObjectURL(preview));
    }
    focus();
  };
  const uploading = items.some((i) => i.uploading);
  const blocked = working || waiting || disabled || uploading || !text.trim();
  const send = () => {
    if (blocked) return;
    if (items.some((i) => i.error)) return setError("Remove the attachment that failed, then send.");
    onSend({
      text: text.trim(),
      attachments: items.map((i) => i.attachment),
      ...(mode ? { mode } : {}),
      ...(aspect ? { aspect } : {}),
      ...(review ? { review } : {}),
    });
    setText("");
    setItems([]);
    setError("");
  };
  const addLink = () => {
    const a = fromUrl(link ?? "");
    if (!a) return setError("Paste a full link that starts with https://");
    add(a);
    setLink(null);
    setError("");
    focus();
  };
  return (
    <div className="dock">
      <form
        className={dropping ? "composer drop" : "composer"}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDropping(true);
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDropping(false);
          upload(e.dataTransfer.files);
        }}
      >
        {items.length > 0 && (
          <div className="chips">
            {items.map((i) => (
              <span key={i.key} className={i.error ? "chip-wrap bad" : "chip-wrap"} title={i.error}>
                <Chip a={i.attachment} />
                {i.uploading && <Loader2 className="spin" aria-label="Uploading" />}
                {i.error && <small>Upload failed</small>}
                <button
                  type="button"
                  onClick={() => setItems((all) => all.filter((x) => x.key !== i.key))}
                  aria-label={`Remove ${i.attachment.name}`}
                >
                  <X />
                </button>
              </span>
            ))}
          </div>
        )}
        {link !== null && (
          <div className="link-row">
            <input
              autoFocus
              type="url"
              value={link}
              placeholder="https://…"
              aria-label="Link to an image, video or page"
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLink();
                }
                if (e.key === "Escape") setLink(null);
              }}
            />
            <button type="button" className="btn" onClick={addLink}>
              Attach link
            </button>
            <button
              type="button"
              className="icon"
              onClick={() => {
                setLink(null);
                setError("");
              }}
              aria-label="Cancel link"
            >
              <X />
            </button>
          </div>
        )}
        <textarea
          ref={box}
          rows={1}
          value={text}
          maxLength={8000}
          onChange={(e) => setText(e.target.value)}
          aria-label="Describe what you want"
          placeholder={
            waiting
              ? "Answer the question above to continue"
              : hasFrames
                ? "Ask for a change, or describe something new"
                : "Describe an image or video"
          }
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              upload(e.clipboardData.files);
            }
          }}
        />
        <div className="tools">
          <input
            ref={file}
            type="file"
            hidden
            multiple
            accept="image/*,video/*,audio/*"
            onChange={(e) => {
              if (e.target.files) upload([...e.target.files]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="icon"
            onClick={() => file.current?.click()}
            aria-label="Attach photos or videos"
            title="Attach photos or videos"
          >
            <Paperclip />
          </button>
          <button
            type="button"
            className="icon"
            onClick={() => setLink("")}
            aria-label="Attach a link"
            title="Attach a link"
          >
            <Link2 />
          </button>
          <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Result type">
            <option value="">Image or video</option>
            <option value="image">Image</option>
            <option value="video">Video</option>
          </select>
          <select value={aspect} onChange={(e) => setAspect(e.target.value)} aria-label="Shape">
            {SHAPES.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <label className="check">
            <input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} />
            Ask me first<span className="wide"> before generating</span>
          </label>
          {working || waiting ? (
            <button
              type="button"
              className="go stop"
              disabled={!canStop || stopping}
              onClick={() => {
                setStopping(true);
                onStop();
              }}
              aria-label="Stop"
            >
              <Square />
            </button>
          ) : (
            <button className="go" disabled={blocked} aria-label="Send">
              <ArrowUp />
            </button>
          )}
        </div>
      </form>
      {error && (
        <p className="error dock-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

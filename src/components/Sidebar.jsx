import { Film, MessageSquare, SquarePen, Trash2, X } from "lucide-react";
import { useState } from "react";
function when(at) {
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
  return days <= 0
    ? "Today"
    : days === 1
      ? "Yesterday"
      : new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
export function Sidebar({ studio: s, open, onClose }) {
  const [confirming, setConfirming] = useState(null);
  const [error, setError] = useState("");
  return (
    <>
      {open && <div className="scrim" onClick={onClose} />}
      <aside className={open ? "side open" : "side"} aria-label="Chats">
        <div className="side-top">
          <span className="brand">
            canvas<i>.</i>
          </span>
          <button className="icon only-small" onClick={onClose} aria-label="Close chats">
            <X />
          </button>
        </div>
        <button
          className="btn new"
          onClick={() => {
            s.startNew();
            onClose();
          }}
        >
          <SquarePen />
          New creation
        </button>
        <nav>
          {s.chats.length === 0 && <p className="hint">Your chats and everything you make will be listed here.</p>}
          {s.chats.map((c) =>
            confirming === c.id ? (
              <div key={c.id} className="confirm">
                <p>Delete this chat for good?</p>
                <button
                  className="btn danger"
                  onClick={() =>
                    s.remove(c.id).then(
                      () => setConfirming(null),
                      (e) => setError(e.message),
                    )
                  }
                >
                  Delete
                </button>
                <button
                  className="btn"
                  autoFocus
                  onClick={() => {
                    setConfirming(null);
                    setError("");
                  }}
                >
                  Keep
                </button>
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
              </div>
            ) : (
              <div key={c.id} className={c.id === s.chat ? "chat on" : "chat"}>
                <button
                  className="chat-open"
                  aria-current={c.id === s.chat}
                  onClick={() => {
                    if (c.id !== s.chat) void s.open(c.id);
                    onClose();
                  }}
                >
                  <span className="thumb">
                    {c.thumb && c.thumbType === "image" ? (
                      <img
                        src={c.thumb}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.style.visibility = "hidden";
                        }}
                      />
                    ) : c.thumbType === "video" ? (
                      <Film />
                    ) : (
                      <MessageSquare />
                    )}
                  </span>
                  <span className="chat-text">
                    <span>{c.title}</span>
                    <small>{when(c.at)}</small>
                  </span>
                </button>
                <button className="icon quiet" onClick={() => setConfirming(c.id)} aria-label={`Delete ${c.title}`}>
                  <Trash2 />
                </button>
              </div>
            ),
          )}
        </nav>
      </aside>
    </>
  );
}

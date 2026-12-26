import { Menu, SquarePen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Composer } from "./components/Composer.jsx";
import { Gate } from "./components/Gate.jsx";
import { Sidebar } from "./components/Sidebar.jsx";
import { TurnView } from "./components/Turn.jsx";
import { isWaiting, isWorking, toAttachment, useStudio } from "./components/useStudio.js";
import { Viewer } from "./components/Viewer.jsx";
import { Welcome } from "./components/Welcome.jsx";

export default function App() {
  const s = useStudio();
  const composer = useRef(null);
  const scroller = useRef(null);
  const pinned = useRef(true);
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState(null);
  const last = s.turns.at(-1);

  // Follow new output, unless the person scrolled up to look at something.
  useEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [s.turns]);
  useEffect(() => {
    pinned.current = true;
  }, [s.turns.length]);

  if (!s.session) return <main aria-busy="true" />;
  if (s.session.locked || !s.session.configured) return <Gate session={s.session} onUnlock={s.boot} />;

  const use = (frame, text = "") => {
    setZoom(null);
    composer.current?.attach(toAttachment(frame), text);
  };
  const empty = s.turns.length === 0 && !s.opening && !s.openError;

  return (
    <div className="app">
      <Sidebar studio={s} open={menu} onClose={() => setMenu(false)} />
      <main className="main">
        <header className="bar">
          <button className="icon only-small" onClick={() => setMenu(true)} aria-label="Open chats">
            <Menu />
          </button>
          <p className="bar-title">{s.chats.find((c) => c.id === s.chat)?.title ?? "New creation"}</p>
          {s.session.demo && (
            <span className="tag">
              Demo mode<span className="wide">: sample media</span>
            </span>
          )}
          {!s.session.demo && s.cost !== null && s.turns.length > 0 && (
            <span className="tag" title="Media cost fal has recorded for this chat">
              ${s.cost.toFixed(2)} this chat
            </span>
          )}
          <button className="icon only-small" onClick={s.startNew} aria-label="New creation">
            <SquarePen />
          </button>
        </header>

        <div
          className="scroll"
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
          }}
        >
          {empty && (
            <Welcome onPick={(t) => composer.current?.fill(t)} onUpload={(t) => composer.current?.pickFile(t)} />
          )}
          {s.opening && (
            <div className="thread" aria-busy="true">
              <div className="ghost" />
              <div className="ghost tall" />
            </div>
          )}
          {s.openError && (
            <div className="thread">
              <div className="notice" role="alert">
                <p>{s.openError}</p>
                <button className="btn" onClick={() => s.chat && s.open(s.chat)}>
                  Reload chat
                </button>
              </div>
            </div>
          )}
          {s.turns.length > 0 && (
            <div className="thread">
              {s.turns.map((t) => (
                <TurnView key={t.key} turn={t} studio={s} isLast={t === last} onUse={use} onZoom={setZoom} />
              ))}
            </div>
          )}
        </div>

        <Composer
          ref={composer}
          working={isWorking(last)}
          waiting={isWaiting(last)}
          disabled={s.opening || Boolean(s.openError)}
          canStop={Boolean(last?.response)}
          hasFrames={s.frames.size > 0}
          onStop={() => last && s.cancel(last)}
          onSend={s.send}
        />
      </main>
      {zoom && <Viewer frame={zoom} onClose={() => setZoom(null)} onUse={use} />}
    </div>
  );
}

import { AlertTriangle, Check, FileText, Film, Music } from "lucide-react";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FrameCard } from "./FrameCard.jsx";
import { Questions } from "./Questions.jsx";
import { isWorking } from "./useStudio.js";
export function Chip({ a, frames }) {
  const f = a.kind === "frame" ? frames?.get(a.artifactId) : undefined;
  const url = a.kind === "frame" ? (f ? (f.media.poster ?? f.media.url) : a.url) : a.url;
  const type = a.kind === "frame" ? (f ? (f.media.poster ? "image" : f.media.type) : a.media) : a.kind;
  const name = a.kind === "frame" ? `Frame ${f?.n ?? (a.frame || "")}`.trim() : a.name;
  return (
    <span className="chip">
      {type === "image" && url ? (
        <img src={url} alt="" />
      ) : type === "video" ? (
        <Film />
      ) : type === "audio" ? (
        <Music />
      ) : (
        <FileText />
      )}
      <span>{name}</span>
    </span>
  );
}
const Text = ({ children }) => (
  <Markdown
    remarkPlugins={[remarkGfm]}
    components={{
      a: ({ children: c, href }) => (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {c}
        </a>
      ),
      // Results arrive as frames, so an image inside the text would be a duplicate.
      img: ({ alt, src }) => (
        <a href={String(src)} target="_blank" rel="noopener noreferrer">
          {alt || "Open image"}
        </a>
      ),
    }}
  >
    {children}
  </Markdown>
);
function Elapsed({ since }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((now - since) / 1000));
  return <span className="elapsed">{s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`}</span>;
}
function Job({ op }) {
  if (op.status === "failed")
    return (
      <div className="job failed">
        <AlertTriangle />
        <div>
          <b>{op.name} didn't work</b>
          <p>{op.error?.message ?? "The model returned an error."}</p>
        </div>
      </div>
    );
  const p = op.progress;
  const share = p?.total ? p.completed / p.total : null;
  return (
    <div className="job">
      <div>
        <b>{op.name}</b>
        <p>{op.status === "queued" ? "Waiting for a free machine" : (p?.message ?? "In progress")}</p>
      </div>
      <div
        className="track"
        role="progressbar"
        aria-label={op.name}
        aria-valuenow={share === null ? undefined : Math.round(share * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i
          className={share === null ? "loop" : ""}
          style={share === null ? undefined : { transform: `scaleX(${share})` }}
        />
      </div>
    </div>
  );
}
/** Lay output out in the order it happened, keeping neighbouring results side by side. */
function layout(output, frames) {
  const rows = [];
  for (const o of output) {
    const cell =
      o.type === "fal.artifact"
        ? frames.get(o.id)
        : o.type === "fal.operation" && o.status !== "completed" && o.status !== "cancelled"
          ? o
          : null;
    if (cell) {
      const row = rows.at(-1);
      if (row?.kind === "row") row.items.push(cell);
      else rows.push({ id: o.id, kind: "row", items: [cell] });
    } else if (o.type === "message" || o.type === "fal.input_request") rows.push({ id: o.id, kind: "item", item: o });
  }
  return rows;
}
export function TurnView({ turn: t, studio, isLast, onUse, onZoom }) {
  const r = t.response;
  const working = isLast && isWorking(t);
  const again = () =>
    studio.send({
      text: t.text,
      attachments: t.attachments.map((a) => {
        const f = a.kind === "frame" ? studio.frames.get(a.artifactId) : undefined;
        return a.kind === "frame" && f ? { ...a, frame: f.n } : a;
      }),
    });
  const problem = (message, action) => (
    <div className="notice" role="alert">
      <p>{message}</p>
      {action}
    </div>
  );
  return (
    <article className="turn">
      <div className="you">
        <p>{t.text}</p>
        {t.attachments.length > 0 && (
          <div className="chips">
            {t.attachments.map((a, i) => (
              <Chip key={i} a={a} frames={studio.frames} />
            ))}
          </div>
        )}
      </div>

      <div className="agent">
        {layout(t.output, studio.frames).map((row) => {
          if (row.kind === "row")
            return (
              <div key={row.id} className="sheet">
                {row.items.map((c) =>
                  "media" in c ? (
                    <FrameCard key={c.artifact.id} frame={c} onUse={onUse} onZoom={onZoom} />
                  ) : (
                    <Job key={c.id} op={c} />
                  ),
                )}
              </div>
            );
          const o = row.item;
          if (o.type === "message")
            return (
              <div key={o.id} className="say">
                {o.content.map((c, i) => {
                  if (c.type === "output_text") return <Text key={i}>{c.text}</Text>;
                  const plan = c.kind === "plan" ? c.data : null;
                  return plan?.steps?.length ? (
                    <div key={i} className="plan">
                      <b>{plan.title ?? "Plan"}</b>
                      <ol>
                        {plan.steps.map((s) => (
                          <li key={s.id}>
                            {s.label}
                            {s.detail && <small>{s.detail}</small>}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ) : (
                    <Text key={i}>{c.fallback_text}</Text>
                  );
                })}
              </div>
            );
          if (o.type !== "fal.input_request") return null;
          if (o.status === "pending" && isLast)
            return <Questions key={o.id} input={o} stuck={null} onAnswer={(a) => studio.answer(t, o.id, a)} />;
          if (r?.stuckAnswer?.inputId === o.id)
            return (
              <Questions
                key={o.id}
                input={o}
                stuck={r.stuckAnswer.message}
                onAnswer={(a) => studio.answer(t, o.id, a)}
              />
            );
          return (
            <p key={o.id} className="answered">
              <Check />
              {o.status === "answered" ? "Answered" : o.status === "rejected" ? "Skipped" : "No longer needed"}
            </p>
          );
        })}

        {working && !t.lost && (
          <p className="status" role="status">
            <i className="pulse" />
            {t.sending ? "Sending" : r?.phase === "cancelling" ? "Stopping" : (r?.activity ?? "Thinking")}{" "}
            <Elapsed since={t.startedAt} />
          </p>
        )}
        {t.sendError &&
          problem(
            t.sendError.retryable
              ? `${t.sendError.message.replace(/ Retrying won't charge you twice\.$/, "")} Retrying won't charge you twice.`
              : t.sendError.message,
            t.sendError.retryable && (
              <button className="btn" onClick={() => studio.retry(t)}>
                Retry
              </button>
            ),
          )}
        {t.lost &&
          problem(
            `${t.lost} The agent may still be working.`,
            <button className="btn" onClick={() => studio.reconnect(t)}>
              Reconnect
            </button>,
          )}
        {r?.status === "failed" &&
          problem(
            r.error?.message ?? "The agent ran into a problem.",
            isLast && (
              <button className="btn" onClick={again}>
                Try again
              </button>
            ),
          )}
        {r?.status === "incomplete" &&
          problem(
            "The agent stopped before finishing. Anything shown above is yours to use.",
            isLast && (
              <button className="btn" onClick={again}>
                Try again
              </button>
            ),
          )}
        {r?.status === "cancelled" && <p className="answered">You stopped this request.</p>}
      </div>
    </article>
  );
}

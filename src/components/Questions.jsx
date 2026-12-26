/** The agent's questions and approvals, answered with taps instead of typing. */
import { useState } from "react";
export function Questions({ input, stuck, onAnswer }) {
  const [picked, setPicked] = useState({});
  const [typed, setTyped] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reply = async (a) => {
    setBusy(true);
    setError("");
    try {
      await onAnswer(a);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  if (stuck)
    return (
      <div className="ask" role="alert">
        <p className="ask-title">Your answer is saved, but the agent couldn't continue</p>
        <p>{stuck}</p>
        <div className="row">
          <button className="btn primary" disabled={busy} onClick={() => reply(null)}>
            Send answer again
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    );
  if (input.kind === "approval")
    return (
      <div className="ask">
        <p className="ask-title">{input.prompt || "Ready to generate?"}</p>
        <p className="hint">Generating uses fal credit. Skipping costs nothing.</p>
        <div className="row">
          {input.accepted_answers.includes("approve") && (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => reply({ kind: "approval", decision: "approve" })}
            >
              Generate
            </button>
          )}
          {input.accepted_answers.includes("reject") && (
            <button className="btn" disabled={busy} onClick={() => reply({ kind: "approval", decision: "reject" })}>
              Skip
            </button>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  const ready = input.questions.every((q) => picked[q.id]?.length || typed[q.id]?.trim());
  return (
    <form
      className="ask"
      onSubmit={(e) => {
        e.preventDefault();
        void reply({
          kind: "answers",
          answers: input.questions.map((q) => ({
            question_id: q.id,
            selected_option_ids: picked[q.id] ?? [],
            ...(q.allow_text && typed[q.id]?.trim() ? { text: typed[q.id].trim().slice(0, 2000) } : {}),
          })),
        });
      }}
    >
      {input.prompt && <p className="ask-title">{input.prompt}</p>}
      {input.questions.map((q) => (
        <fieldset key={q.id} disabled={busy}>
          <legend>
            {q.text}
            {q.multiple && <small> Choose any that apply</small>}
          </legend>
          <div className="options">
            {q.options.map((o) => {
              const on = picked[q.id]?.includes(o.id) ?? false;
              return (
                <button
                  type="button"
                  key={o.id}
                  aria-pressed={on}
                  className="option"
                  onClick={() =>
                    setPicked((p) => ({
                      ...p,
                      [q.id]: on ? p[q.id].filter((x) => x !== o.id) : q.multiple ? [...(p[q.id] ?? []), o.id] : [o.id],
                    }))
                  }
                >
                  {o.label}
                  {o.description && <small>{o.description}</small>}
                </button>
              );
            })}
          </div>
          {q.allow_text && (
            <input
              value={typed[q.id] ?? ""}
              maxLength={2000}
              onChange={(e) => setTyped((t) => ({ ...t, [q.id]: e.target.value }))}
              placeholder={q.options.length ? "Or say it in your own words" : "Your answer"}
              aria-label={`${q.text} Your own answer`}
            />
          )}
        </fieldset>
      ))}
      <div className="row">
        <button className="btn primary" disabled={!ready || busy}>
          {busy ? "Sending" : "Continue"}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

import { useState } from "react";
import { api } from "./api.js";
export function Gate({ session, onUnlock }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  if (!session.configured)
    return (
      <main className="gate">
        <h1>One step left: add your fal key</h1>
        <p>
          Put <code>FAL_KEY=…</code> in <code>.env</code> and restart the app. The key needs the AGENT permission
          preset.
        </p>
        <p>
          To look around without a key, run <code>npm run demo</code>.
        </p>
      </main>
    );
  return (
    <main className="gate">
      <h1>Enter the access code</h1>
      <p>Each generation uses the owner's fal credit, so this app is open to people with the code.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          try {
            await api.unlock(code);
            onUnlock();
          } catch (err) {
            setError(err.message);
          }
        }}
      >
        <label htmlFor="code">Access code</label>
        <div className="row">
          <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus autoComplete="off" />
          <button className="btn primary" disabled={!code}>
            Continue
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}

/** The web server. It holds the fal key, so every fal request goes through here. */
import "dotenv/config";
import { createHash, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import { MAX_UPLOAD_BYTES } from "../shared/media.js";
import { demoMedia } from "./lib/demo-media.js";
import { describe, openHandle, UserError } from "./lib/errors.js";
import { agent, createUpload, isConfigured, isDemo, toSnapshot } from "./lib/fal.js";
import { findViolation } from "./lib/guard.js";
import { fromHandle, toHandle } from "./lib/handles.js";
import { falCredentialSource } from "./lib/credentials.js";
import { toTurns } from "./lib/history.js";
import { checkKey, toAgentRequest } from "./lib/request.js";

if (process.argv.includes("--demo")) process.env.FAL_DEMO = "1";
const PORT = Number(process.env.PORT || 8787);
const app = express();
app.set("trust proxy", 1);
if (isDemo()) app.use("/api/demo-media", demoMedia);
app.use(express.json({ limit: "200kb" }));

/* ---------- Access code (optional) ---------- */

const hash = (value) => createHash("sha256").update(String(value)).digest();
const codeId = () => hash(process.env.ACCESS_CODE).toString("base64url");
function isUnlocked(req) {
  if (!process.env.ACCESS_CODE || !isConfigured()) return true;
  const cookie = req.headers.cookie?.split("; ").find((c) => c.startsWith("canvas_access="));
  return fromHandle("access", decodeURIComponent(cookie?.slice("canvas_access=".length) ?? "")) === codeId();
}

app.get("/api/session", (req, res) => {
  res.json({
    locked: !isUnlocked(req),
    demo: isDemo(),
    configured: isConfigured(),
    credentialSource: falCredentialSource(),
  });
});

app.post("/api/session", (req, res) => {
  if (!process.env.ACCESS_CODE || !isConfigured()) return res.json({ ok: true });
  if (!timingSafeEqual(hash(req.body?.code), hash(process.env.ACCESS_CODE)))
    return res.status(401).json({ error: { message: "That code didn't match.", retryable: true } });
  res.cookie("canvas_access", toHandle("access", codeId()), {
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  res.json({ ok: true });
});

/** Wraps a route: checks setup and access first, and keeps errors readable. */
const guarded = (work) => async (req, res) => {
  try {
    if (!isConfigured())
      throw new UserError("No fal key is set. Add FAL_KEY to .env and restart, or run npm run demo.", 503);
    if (!isUnlocked(req)) throw new UserError("Enter the access code to continue.", 401);
    await work(req, res);
  } catch (error) {
    if (!(error instanceof UserError))
      console.error(`[canvas] ${req.method} ${req.path}:`, error.status ?? "", error.message);
    if (res.headersSent) return res.end();
    const { status, message, retryable } = describe(error);
    res.status(status).json({ error: { message, retryable } });
  }
};

/* ---------- Talking to the agent ---------- */

/** Starts the work and returns at once. Watching it is a separate request, so a dropped connection costs nothing. */
app.post(
  "/api/messages",
  guarded(async (req, res) => {
    const accepted = await agent().responses.create(toAgentRequest(req.body ?? {}), {
      idempotencyKey: checkKey(req.body?.key),
      timeoutMs: 45_000,
    });
    res.json(toSnapshot(accepted));
  }),
);

/** Sends a full snapshot each time something changes. The browser reconnects here by itself if the line drops. */
app.get(
  "/api/responses/:id/stream",
  guarded(async (req, res) => {
    const id = openHandle("response", req.params.id);
    const stop = new AbortController();
    // Closing the tab stops watching. It does not cancel the generation.
    res.on("close", () => stop.abort());
    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const heartbeat = setInterval(() => res.write(": keep-alive\n\n"), 15_000);
    try {
      for await (const response of agent().responses.stream(id, { signal: stop.signal })) {
        const violation = findViolation(response);
        if (violation) {
          console.error(`[canvas] stopped a run that used something outside the approved models: ${violation}`);
          await agent()
            .responses.cancel(id, { timeoutMs: 30_000 })
            .catch(() => {});
          throw new UserError("Stopped: the agent tried to use a model this app doesn't allow. Start a new request.");
        }
        send("snapshot", toSnapshot(response));
      }
      send("end", {});
    } catch (error) {
      if (!stop.signal.aborted) {
        console.error("[canvas] stream:", error.status ?? "", error.message);
        send("problem", describe(error));
      }
    } finally {
      clearInterval(heartbeat);
      res.end();
    }
  }),
);

/** Answers a question or approval. */
app.post(
  "/api/responses/:id/answer",
  guarded(async (req, res) => {
    const { inputId, answer, key } = req.body ?? {};
    const updated = await agent().responses.answer(
      openHandle("response", req.params.id),
      { input_request_id: inputId, answer },
      { idempotencyKey: checkKey(key), timeoutMs: 45_000 },
    );
    res.json(toSnapshot(updated));
  }),
);

app.post(
  "/api/responses/:id/cancel",
  guarded(async (req, res) => {
    res.json(toSnapshot(await agent().responses.cancel(openHandle("response", req.params.id), { timeoutMs: 30_000 })));
  }),
);

/* ---------- Past chats ---------- */

async function allItems(id) {
  for (let attempt = 0; ; attempt++) {
    try {
      const items = [];
      let cursor;
      do {
        const page = await agent().conversations.items.list(id, { limit: 100, cursor });
        items.push(...page.data);
        cursor = page.next_cursor ?? undefined;
      } while (cursor);
      return items;
    } catch (error) {
      // fal returns 409 when the chat changes while we read it. Start again, twice at most.
      if (error.status !== 409 || attempt >= 2) throw error;
    }
  }
}

app.get(
  "/api/conversations/:id",
  guarded(async (req, res) => {
    const id = openHandle("conversation", req.params.id);
    // Cost is a nice-to-have, so its failure must never stop a chat from opening.
    const cost = agent()
      .conversations.generationSummary(id)
      .then(
        (s) => s.totalCostNanoUsd / 1e9,
        () => null,
      );
    if ("cost" in req.query) return res.json({ costUsd: await cost });

    const turns = toTurns(await allItems(id));
    // Only the newest turn can still be running or waiting for an answer.
    const lastId = turns.at(-1)?.responseId;
    const live = lastId
      ? await agent()
          .responses.retrieve(lastId)
          .then(toSnapshot, () => null)
      : null;
    res.json({
      turns: turns.map(({ text, attachments, output }, i) => ({
        text,
        attachments,
        output,
        response: i === turns.length - 1 ? live : null,
      })),
      costUsd: await cost,
    });
  }),
);

app.delete(
  "/api/conversations/:id",
  guarded(async (req, res) => {
    const result = await agent().conversations.delete(openHandle("conversation", req.params.id));
    res.json({ deleted: result.deleted });
  }),
);

/* ---------- Uploads ---------- */

/** Returns a one-time address, and the browser sends the file straight to fal storage. */
app.post(
  "/api/uploads",
  guarded(async (req, res) => {
    const { name, mime, size } = req.body ?? {};
    if (!/^image\/[\w.+-]+$/.test(String(mime))) throw new UserError("Attach an image file.");
    if (!(size > 0 && size <= MAX_UPLOAD_BYTES)) throw new UserError("Files can be up to 90 MB.");
    res.json(await createUpload(String(name).slice(0, 120) || "upload", mime));
  }),
);

/* ---------- The built page ---------- */

// fileURLToPath matters: a URL's own pathname is not a valid path on Windows.
const dist = fileURLToPath(new URL("../dist", import.meta.url));
app.use("/api", (_req, res) => res.status(404).json({ error: { message: "Not found.", retryable: false } }));
app.use(express.static(dist));
app.get("*", (_req, res) => res.sendFile("index.html", { root: dist }));

app.use((error, _req, res, _next) => {
  res.status(error.status ?? 500).json({ error: { message: "That request wasn't readable.", retryable: false } });
});

app.listen(PORT, () => {
  console.log(
    `Canvas server on http://localhost:${PORT}${isDemo() ? " (demo mode: sample media, no credit used)" : ""}`,
  );
  if (!isConfigured())
    console.warn(
      "fal credentials are not set. Add FAL_KEY or FAL_KEY_ID + FAL_KEY_SECRET to .env, or run: npm run demo",
    );
  else if (!isDemo()) console.log(`fal credentials loaded from ${falCredentialSource()}. The secret is not displayed.`);
});

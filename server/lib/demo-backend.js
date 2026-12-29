/**
 * A stand-in for fal's servers, used by `npm run demo` and the tests. It replaces `fetch` underneath the real SDK
 * and speaks the same format. It returns sample images, runs no model and spends nothing.
 */
import { isModelNote } from "./guard.js";

// Route files are bundled separately, so shared state has to sit on globalThis.
const g = globalThis;
export const demo = (g.__canvasDemo ??= {
  runs: new Map(),
  chats: new Map(),
  keys: new Map(),
  uploads: new Map(),
  n: 0,
});
const pace = Number(process.env.FAL_DEMO_PACE ?? 1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * pace));
const nextId = (p) => `${p}_${Date.now().toString(36)}${(++demo.n).toString(36)}`;
const json = (body, status = 200) => Response.json(body, { status });
const fail = (status, message) => json({ error: { code: "demo", message } }, status);
const done = (r) => ["completed", "incomplete", "failed", "cancelled"].includes(r.status);
const bump = (run) => void run.response.fal.sequence_number++;
function setActivity(run, label) {
  run.response.fal.activities = label
    ? [
        {
          id: nextId("act"),
          turn_id: run.response.id,
          kind: "tool",
          node: "demo",
          label,
          status: "running",
          started_at: Date.now(),
        },
      ]
    : [];
  bump(run);
}
async function say(run, text) {
  const part = { type: "output_text", text: "", annotations: [] };
  const message = { id: nextId("msg"), type: "message", role: "assistant", status: "in_progress", content: [part] };
  run.response.output.push(message);
  for (const word of text.split(/(?<= )/)) {
    if (done(run.response)) return;
    part.text += word;
    bump(run);
    await sleep(28);
  }
  message.status = "completed";
  bump(run);
}
async function generate(run) {
  const jobs = Array.from({ length: run.count }, () => {
    const op = {
      id: nextId("op"),
      type: "fal.operation",
      kind: "generation",
      name: `${run.hasReference ? "Edit" : "Generate"} ${run.media}`,
      status: "in_progress",
      artifact_ids: [],
      error: null,
    };
    run.response.output.push(op);
    return op;
  });
  setActivity(run, "Rendering image");
  await Promise.all(
    jobs.map(async (op, i) => {
      const total = 4;
      for (let step = 1; step <= total; step++) {
        await sleep(420 + i * 160);
        if (done(run.response)) return;
        op.progress = { completed: step, total };
        bump(run);
      }
      if (/\bfail\b/i.test(run.text) && i === 0) {
        op.status = "failed";
        op.error = { code: "generation_failed", message: "The model couldn't finish this one." };
        bump(run);
        return;
      }
      const artifact = {
        id: nextId("art"),
        type: "fal.artifact",
        kind: "media",
        media_type: run.media,
        revision: 1,
        produced_by: op.id,
        files: [
          {
            role: "output",
            url: `/api/demo-media/frame?seed=${demo.n}`,
            mime_type: "image/svg+xml",
          },
        ],
      };
      op.status = "completed";
      op.artifact_ids = [artifact.id];
      run.response.output.push(artifact);
      bump(run);
    }),
  );
}
function ask(run, request) {
  const id = nextId("input");
  setActivity(run, null);
  run.response.output.push({ id, type: "fal.input_request", status: "pending", ...request });
  run.response.fal.pending_input_ids = [id];
  run.response.fal.phase = "waiting_for_input";
  bump(run);
  return new Promise((resolve) => {
    run.resume = (answer) => {
      const item = run.response.output.find((o) => o.id === id);
      item.status = answer.kind === "approval" && answer.decision === "reject" ? "rejected" : "answered";
      run.response.fal.pending_input_ids = [];
      run.response.fal.phase = "running";
      run.resume = undefined;
      bump(run);
      resolve(answer);
    };
  });
}
async function perform(run, review) {
  const r = run.response;
  await sleep(350);
  r.status = "in_progress";
  r.fal.phase = "running";
  setActivity(run, "Reading your request");
  await sleep(700);
  if (done(r)) return;
  if (/\blogo\b/i.test(run.text) && !run.hasReference) {
    await say(run, "Two quick choices will get this closer on the first try.");
    await ask(run, {
      kind: "clarification",
      prompt: "Before I start",
      questions: [
        {
          id: "style",
          text: "Which direction fits best?",
          multiple: false,
          allow_text: true,
          options: [
            { id: "geo", label: "Geometric", description: "Simple shapes, works at any size" },
            { id: "hand", label: "Hand-drawn", description: "Loose lines, warm and informal" },
            { id: "type", label: "Lettering only" },
          ],
        },
        {
          id: "use",
          text: "Where will it be used?",
          multiple: true,
          allow_text: false,
          options: [
            { id: "web", label: "Website" },
            { id: "print", label: "Print" },
            { id: "social", label: "Social profiles" },
          ],
        },
      ],
    });
  }
  if (done(r)) return;
  if (review) {
    const target = nextId("op");
    const answer = await ask(run, {
      kind: "approval",
      prompt: `Generate ${run.count} ${run.media}${run.count > 1 ? "s" : ""}?`,
      target: { item_id: target, revision: 1 },
      accepted_answers: ["approve", "reject"],
    });
    if (answer.kind === "approval" && answer.decision === "reject") {
      await say(run, "Nothing was generated. Tell me what to change and I'll try a different approach.");
      return finish(run);
    }
  }
  if (done(r)) return;
  await say(
    run,
    run.hasReference
      ? "I'll work from the frame you attached and keep everything you didn't mention the same."
      : `I'll make ${run.count > 1 ? `${run.count} takes so you can compare` : `one ${run.media}`}.`,
  );
  await generate(run);
  if (done(r)) return;
  setActivity(run, null);
  await say(
    run,
    "These are **sample files**, because the app is in demo mode. With a fal key, your real results appear here.",
  );
  finish(run);
}
function finish(run) {
  if (done(run.response)) return;
  run.response.status = "completed";
  run.response.fal.phase = "finished";
  setActivity(run, null);
}
function start(request) {
  const chat = request.conversation ?? nextId("conv");
  if (request.conversation && !demo.chats.has(chat)) return null;
  const content =
    typeof request.input === "string" ? [{ type: "input_text", text: request.input }] : request.input[0].content;
  const text = content.map((c) => (c.type === "input_text" && !isModelNote(c.text) ? c.text : "")).join(" ");
  const hasReference = content.some((c) => c.type !== "input_text");
  const run = {
    text,
    hasReference,
    media: "image",
    count: hasReference ? 1 : /\b(two|2|variations|takes|options)\b/i.test(text) ? 2 : 1,
    response: {
      id: nextId("resp"),
      status: "queued",
      output: [],
      error: null,
      usage: null,
      fal: {
        conversation_id: chat,
        phase: "queued",
        sequence_number: 0,
        pending_input_ids: [],
        final_artifact_ids: [],
        activities: [],
      },
    },
  };
  const items = demo.chats.get(chat) ?? [];
  items.push({
    id: nextId("item"),
    response_id: run.response.id,
    sequence_number: items.length,
    type: "input",
    input: request.input,
  });
  demo.chats.set(chat, items);
  demo.runs.set(run.response.id, run);
  void perform(run, Boolean(request.fal?.generation_settings_overrides?.reviewBeforeGenerating));
  return run;
}
function itemsOf(chat) {
  let seq = 0;
  return (demo.chats.get(chat) ?? []).flatMap((input) => {
    const outputs = demo.runs.get(input.response_id).response.output;
    return [
      { ...input, sequence_number: seq++ },
      ...outputs.map((item) => ({
        id: `it_${item.id}`,
        response_id: input.response_id,
        sequence_number: seq++,
        type: "output",
        item,
      })),
    ];
  });
}
function sse(run, after, signal) {
  const enc = new TextEncoder();
  let cursor = after;
  return new Response(
    new ReadableStream({
      async start(c) {
        while (!signal?.aborted) {
          const { response } = run;
          const seq = response.fal.sequence_number;
          if (seq > cursor) {
            cursor = seq;
            try {
              c.enqueue(
                enc.encode(
                  `data: ${JSON.stringify({ type: "response.updated", sequence_number: seq, response_id: response.id, response })}\n\n`,
                ),
              );
            } catch {
              return;
            }
            if (done(response) || response.fal.phase === "waiting_for_input") break;
          }
          await new Promise((r) => setTimeout(r, 30));
        }
        try {
          c.close();
        } catch {}
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
}
export const demoFetch = async (input, init) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  const method = (init?.method ?? "GET").toUpperCase();
  const raw = typeof init?.body === "string" ? init.body : "{}";
  const body = JSON.parse(raw);
  if (url.pathname === "/storage/upload/initiate") {
    const id = nextId("up");
    demo.uploads.set(id, { mime: body.content_type, bytes: Buffer.alloc(0) });
    // Attachments must be absolute links, exactly as fal's storage returns them.
    const base = process.env.DEMO_ORIGIN ?? `http://localhost:${process.env.PORT ?? 8787}`;
    return json({ upload_url: `/api/demo-media/${id}`, file_url: `${base}/api/demo-media/${id}` });
  }
  const [, resource, id, action] = url.pathname.replace("/api/agent-v2/sdk", "").split("/");
  if (resource === "responses") {
    if (method === "POST" && !id) {
      const key = new Headers(init?.headers).get("Idempotency-Key") ?? "";
      const seen = demo.keys.get(key);
      if (seen)
        return seen.body === raw
          ? json(demo.runs.get(seen.id).response)
          : fail(409, "Key reused with a different body");
      const run = start(body);
      if (!run) return fail(404, "Conversation not found");
      demo.keys.set(key, { body: raw, id: run.response.id });
      return json(run.response);
    }
    const run = demo.runs.get(decodeURIComponent(id ?? ""));
    if (!run) return fail(404, "Response not found");
    if (method === "GET")
      return url.searchParams.has("stream")
        ? sse(run, Number(url.searchParams.get("starting_after")), init?.signal)
        : json(run.response);
    if (action === "input") {
      if (run.resume && run.response.fal.pending_input_ids.includes(body.input_request_id)) run.resume(body.answer);
      return json(run.response);
    }
    if (action === "cancel") {
      if (!done(run.response)) {
        run.response.status = "cancelled";
        run.response.fal.phase = "finished";
        run.response.fal.pending_input_ids = [];
        for (const o of run.response.output) {
          if (o.type === "fal.operation" && o.status === "in_progress") o.status = "cancelled";
          if (o.type === "fal.input_request" && o.status === "pending") o.status = "cancelled";
        }
        setActivity(run, null);
      }
      return json(run.response);
    }
  }
  if (resource === "conversations" && id) {
    const chat = decodeURIComponent(id);
    if (!demo.chats.has(chat)) return fail(404, "Conversation not found");
    if (method === "DELETE") {
      demo.chats.delete(chat);
      return json({ id: chat, deleted: true });
    }
    if (action === "items") return json({ data: itemsOf(chat), next_cursor: null });
    if (action === "generation-summary") return json({ totalCostNanoUsd: 0, models: [] });
  }
  return fail(404, `Demo backend has no ${method} ${url.pathname}`);
};

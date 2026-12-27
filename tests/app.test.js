import assert from "node:assert/strict";
import { test } from "node:test";

process.env.FAL_DEMO = "1";
process.env.FAL_DEMO_PACE = "0.02";
const { agent, toSnapshot } = await import("../server/lib/fal.js");
const { fromHandle, toHandle } = await import("../server/lib/handles.js");
const { resolveFalCredentials, falCredentialSource } = await import("../server/lib/credentials.js");
const { toAgentRequest } = await import("../server/lib/request.js");
const { toTurns } = await import("../server/lib/history.js");
const { frameNumbersIn, fromUrl } = await import("../shared/media.js");

const ask = (text, extra = {}) => toAgentRequest({ key: "k", text, attachments: [], ...extra });

test("a request goes in and an image comes back", async () => {
  const r = await agent().run(ask("a fox in snow"));
  assert.equal(r.status, "completed");
  assert.equal(r.artifacts[0].media_type, "image");
});

test("a video request returns a video", async () => {
  const r = await agent().run(ask("a video of waves"));
  assert.equal(r.artifacts[0].media_type, "video");
});

test("retrying with the same key never starts a second run", async () => {
  const [a, b] = [
    await agent().responses.create(ask("one"), { idempotencyKey: "same-key" }),
    await agent().responses.create(ask("one"), { idempotencyKey: "same-key" }),
  ];
  assert.equal(a.id, b.id);
  await assert.rejects(agent().responses.create(ask("changed"), { idempotencyKey: "same-key" }), { status: 409 });
});

test("the agent stops for approval, and rejecting generates nothing", async () => {
  const r = await agent().run(ask("a fox", { review: true }));
  assert.equal(r.fal.phase, "waiting_for_input");
  await agent().responses.answer(r.id, {
    input_request_id: r.pending_inputs[0].id,
    answer: { kind: "approval", decision: "reject" },
  });
  const after = await agent().responses.wait(r.id, { pollIntervalMs: 20 });
  assert.equal(after.status, "completed");
  assert.equal(after.artifacts.length, 0);
});

test("history rebuilds every turn, including the frame it was based on", async () => {
  const first = await agent().run(ask("a fox"));
  const frame = first.artifacts[0];
  await agent().run(
    ask("warmer", {
      conversation: toHandle("conversation", first.fal.conversation_id),
      attachments: [{ kind: "frame", artifactId: frame.id, frame: 1, url: "", media: "image", name: "" }],
    }),
  );
  const turns = toTurns((await agent().conversations.items.list(first.fal.conversation_id)).data);
  assert.deepEqual(
    turns.map((t) => t.text),
    ["a fox", "warmer"],
  );
  assert.equal(turns[1].attachments[0].artifactId, frame.id);
  assert.ok(turns[0].output.some((o) => o.id === frame.id));
});

test("handles can't be forged or swapped between kinds", () => {
  const h = toHandle("conversation", "conv_1");
  assert.equal(fromHandle("conversation", h), "conv_1");
  assert.equal(fromHandle("response", h), null);
  assert.equal(fromHandle("conversation", h.replace("conv_1", "conv_2")), null);
  assert.equal(fromHandle("conversation", "conv_1"), null);
  assert.throws(() => ask("x", { conversation: "conv_1" }), { status: 404 });
});

test("snapshots never leak raw IDs or tool arguments", async () => {
  const r = await agent().run(ask("a fox"));
  const s = toSnapshot(r);
  assert.notEqual(s.id, r.id);
  assert.ok(!("fal" in s));
});

test("the Image and Video buttons reach the agent but stay out of the chat text", async () => {
  const r = await agent().run(ask("a harbour", { mode: "video" }));
  assert.equal(r.artifacts[0].media_type, "video");
  assert.equal(toTurns((await agent().conversations.items.list(r.fal.conversation_id)).data)[0].text, "a harbour");
});

test("a key without Agent access is explained", async () => {
  const { describe } = await import("../server/lib/errors.js");
  const e = Object.assign(new Error("This API key requires the AGENT preset permissions"), { status: 403 });
  assert.match(describe(e).message, /AGENT permission preset/);
});

test("a locked fal account is explained", async () => {
  const { describe } = await import("../server/lib/errors.js");
  const result = describe(Object.assign(new Error("Account is locked"), { status: 403 }));
  assert.match(result.message, /out of credit/);
  assert.equal(result.retryable, true);
});

test("fal credentials accept a raw combined key", () => {
  assert.equal(resolveFalCredentials({ FAL_KEY: "id-123:secret-456" }), "id-123:secret-456");
  assert.equal(falCredentialSource({ FAL_KEY: "id-123:secret-456" }), "FAL_KEY");
});

test("fal credentials remove a copied Authorization header prefix", () => {
  assert.equal(resolveFalCredentials({ FAL_KEY: "  Authorization: Key id-123:secret-456  " }), "id-123:secret-456");
  assert.equal(resolveFalCredentials({ FAL_KEY: "Key id-123:secret-456" }), "id-123:secret-456");
});

test("fal credentials support separate key ID and secret variables", () => {
  const env = { FAL_KEY: "", FAL_KEY_ID: "id-123", FAL_KEY_SECRET: "secret-456" };
  assert.equal(resolveFalCredentials(env), "id-123:secret-456");
  assert.equal(falCredentialSource(env), "FAL_KEY_ID + FAL_KEY_SECRET");
  assert.equal(resolveFalCredentials({ FAL_KEY_ID: "id-only" }), "");
});

test("input is validated", () => {
  assert.throws(() => ask("  "));
  assert.throws(() => ask("x", { attachments: [{ kind: "image", url: "file:///etc/passwd", name: "" }] }));
  assert.throws(() => ask("x", { aspect: "7:3" }));
  assert.equal(fromUrl("https://a.co/cat.png?x=1")?.kind, "image");
  assert.equal(fromUrl("javascript:alert(1)"), null);
  assert.deepEqual(frameNumbersIn("make frame 2 like Frame #11, frame 2"), [2, 11]);
});

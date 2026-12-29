/**
 * Checks the fal Agent key without starting a generation (no media credits used).
 * -- --generate makes one image. -- --full makes one image and then edits it. Both use a little credit.
 */
import "dotenv/config";
import { createFalClient } from "@fal-ai/client";
import { resolveFalCredentials, falCredentialSource } from "../server/lib/credentials.js";
import { describe } from "../server/lib/errors.js";
import { toHandle } from "../server/lib/handles.js";
import { toAgentRequest } from "../server/lib/request.js";
import { ALLOWED } from "../shared/models.js";

const credentials = resolveFalCredentials();
if (!credentials) {
  console.error(
    "No fal credentials found. Add FAL_KEY=key_id:key_secret to .env, or set both FAL_KEY_ID and FAL_KEY_SECRET.",
  );
  process.exit(1);
}

if (/\s/.test(credentials)) {
  console.error("The fal key contains internal spaces. Copy the full key again and paste it without extra spaces.");
  process.exit(1);
}

console.log(`Found credentials in ${falCredentialSource()}. Secret value is hidden.`);
if (!credentials.includes(":")) {
  console.warn(
    "The current fal key format is usually key_id:key_secret. If this was copied from the dashboard, make sure both parts were copied.",
  );
}
console.log("Checking fal Agent access without generating media…");

/** Uses the same request builder as the app, so this tests the real limits too. */
async function liveTest(withEdit) {
  const send = async (label, text, extra = {}) => {
    console.log(`${label}. This uses a little credit…`);
    const request = toAgentRequest({ text, attachments: [], model: "fal-ai/flux/schnell", ...extra });
    let result = await agent.run(request, { timeoutMs: 300_000 });
    // The agent may stop to ask. Approve, or take the first option, so the check can finish unattended.
    for (let i = 0; i < 3 && result.pending_inputs.length; i++) {
      const ask = result.pending_inputs[0];
      console.log(`  The agent asked: ${ask.prompt || "a question"}`);
      const answer =
        ask.kind === "approval"
          ? { kind: "approval", decision: "approve" }
          : {
              kind: "answers",
              answers: ask.questions.map((q) => ({
                question_id: q.id,
                selected_option_ids: q.options.slice(0, 1).map((o) => o.id),
                ...(q.options.length ? {} : { text: "Your choice" }),
              })),
            };
      await agent.responses.answer(result.id, { input_request_id: ask.id, answer });
      result = await agent.responses.wait(result.id, { timeoutMs: 300_000 });
    }
    const image = result.artifacts.find((a) => a.media_type === "image" && a.files?.length);
    if (!image) {
      const why = result.error?.message ?? (result.output_text || "No output returned.");
      throw new Error(`No image came back (status: ${result.status}). ${why}`);
    }
    console.log(`  Image: ${image.files[0].url}`);
    return { id: result.fal.conversation_id, image };
  };
  const made = await send(
    "Making one image",
    "A simple square illustration of one red paper boat on calm blue water, plain background.",
  );
  if (withEdit)
    await send("Editing that image", "Change the boat to blue and keep everything else the same.", {
      conversation: toHandle("conversation", made.id),
      attachments: [{ kind: "frame", artifactId: made.image.id }],
    });
  const { models } = await agent.conversations.generationSummary(made.id);
  if (!models.length) console.log("fal has not listed the models used yet. Check them in the fal dashboard.");
  for (const m of models) {
    const ok = ALLOWED.has(m.endpointId);
    console.log(`  Model used: ${m.endpointId} ${ok ? "(approved)" : "(NOT APPROVED)"}`);
    if (!ok) process.exitCode = 1;
  }
}

const agent = createFalClient({ credentials }).agent;
try {
  await agent.conversations.list({ limit: 1, timeoutMs: 20_000 });
  console.log("Success: fal accepted the key and the key can access the Agent.");
  const full = process.argv.includes("--full");
  if (full || process.argv.includes("--generate")) await liveTest(full);
} catch (error) {
  const status = error?.status ?? error?.cause?.status ?? error?.response?.status ?? "unknown";
  if (/^No image came back/.test(error?.message)) {
    console.error(error.message);
    process.exit(1);
  }
  const friendly = describe({ status, message: error?.message ?? "Request failed" });
  console.error(`Fal check failed (HTTP ${status}): ${friendly.message}`);
  if (status === 401) console.error("Likely cause: wrong, incomplete, expired, or revoked key.");
  else if (status === 403 && /AGENT/.test(error.message))
    console.error(
      "To make an AGENT key: python -m fal auth login, then python -m fal keys create --preset AGENT --desc canvas",
    );
  else if (status === 402) console.error("Likely cause: the fal account needs a credit top-up for paid generation.");
  else if (status === "unknown")
    console.error("Check the internet connection and confirm Node.js 22.22 or later is installed.");
  console.error("The key itself was not printed. Do not share it in screenshots or chat.");
  process.exitCode = 1;
}

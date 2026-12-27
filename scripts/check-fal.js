/**
 * Checks the fal Agent key without starting a generation (no media credits used).
 * Add -- --generate only when you explicitly want to make one paid test image.
 */
import "dotenv/config";
import { createFalClient } from "@fal-ai/client";
import { resolveFalCredentials, falCredentialSource } from "../server/lib/credentials.js";
import { describe } from "../server/lib/errors.js";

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

const agent = createFalClient({ credentials }).agent;
try {
  await agent.conversations.list({ limit: 1, timeoutMs: 20_000 });
  console.log("Success: fal accepted the key and the key can access the Agent.");
  if (process.argv.includes("--generate")) {
    console.log("Starting one image generation. This may use fal credit…");
    const result = await agent.run(
      { input: "Make one simple image of a red paper boat on calm water. Do not ask questions." },
      { timeoutMs: 300_000 },
    );
    const url = result.artifacts?.flatMap((artifact) => artifact.files ?? []).find((file) => file.url)?.url;
    if (url) console.log(`Image generated successfully: ${url}`);
    else {
      console.error(
        `The key was accepted, but the Agent did not return an image. Status: ${result.status}. ${result.error?.message ?? result.output_text ?? "No output returned."}`,
      );
      process.exitCode = 1;
    }
  }
} catch (error) {
  const status = error?.status ?? error?.cause?.status ?? error?.response?.status ?? "unknown";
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

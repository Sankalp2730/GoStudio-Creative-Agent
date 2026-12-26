/** npm run check:fal: checks the key for free. Add -- --generate to make one real image (uses a little credit). */
import "dotenv/config";
import { createFalClient } from "@fal-ai/client";
import { describe } from "../server/lib/errors.js";

if (!process.env.FAL_KEY) {
  console.error("FAL_KEY is empty. Add it to .env first.");
  process.exit(1);
}
const { agent } = createFalClient({ credentials: process.env.FAL_KEY });
try {
  await agent.conversations.list({ limit: 1 });
  console.log("The key works and can use the Agent.");
  if (process.argv.includes("--generate")) {
    console.log("Making one image...");
    const result = await agent.run("Make one simple image of a red paper boat on calm water. Do not ask questions.", {
      timeoutMs: 300_000,
    });
    const url = result.artifacts[0]?.files?.[0]?.url;
    console.log(
      url
        ? `It works: ${url}`
        : `No image came back. Status: ${result.status}. ${result.error?.message ?? result.output_text}`,
    );
    if (!url) process.exitCode = 1;
  }
} catch (error) {
  console.error(`Not working yet: ${describe(error).message}`);
  process.exitCode = 1;
}

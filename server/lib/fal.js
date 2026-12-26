import { createFalClient } from "@fal-ai/client";
import { resolveFalCredentials } from "./credentials.js";
import { demoFetch } from "./demo-backend.js";
import { toHandle } from "./handles.js";
export const isDemo = () => process.env.FAL_DEMO === "1";
export const isConfigured = () => isDemo() || Boolean(resolveFalCredentials());
/** Demo mode swaps only the network layer, so the real SDK still runs on every request. */
export function agent() {
  return isDemo()
    ? createFalClient({ credentials: "demo", fetch: demoFetch }).agent
    : createFalClient({ credentials: resolveFalCredentials() }).agent;
}
/** Trim a fal response to what the interface needs. Reasoning text and tool arguments stay on the server. */
export function toSnapshot(r) {
  const running = r.fal.activities?.filter((a) => a.status === "running") ?? [];
  const stuck = r.fal.pending_submission;
  return {
    id: toHandle("response", r.id),
    conversation: toHandle("conversation", r.fal.conversation_id),
    status: r.status,
    phase: r.fal.phase,
    seq: r.fal.sequence_number,
    output: r.output,
    pendingInputIds: r.fal.pending_input_ids,
    activity: running.at(-1)?.label ?? null,
    error: r.error,
    stuckAnswer: stuck ? { inputId: stuck.input_request_id, message: stuck.error.message } : null,
  };
}
/** Ask fal for a one-time upload URL, so the browser sends the file straight to storage, not through us. */
export async function createUpload(name, mime) {
  const res = await (isDemo() ? demoFetch : fetch)(
    "https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Key ${resolveFalCredentials() || "demo"}` },
      body: JSON.stringify({ content_type: mime, file_name: name }),
    },
  );
  if (!res.ok) throw Object.assign(new Error("fal storage refused the upload"), { status: res.status });
  const data = await res.json();
  return { uploadUrl: data.upload_url, fileUrl: data.file_url };
}

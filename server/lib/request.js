/** Checks what the browser sent and turns it into a fal Agent request. */
import { openHandle, UserError } from "./errors.js";
const ASPECTS = new Set(["1:1", "16:9", "9:16", "4:3", "3:4"]);
export const MAX_ATTACHMENTS = 8;
export const MAX_TEXT = 8000;
/** The Image and Video buttons add one of these lines, so the agent does not have to guess. */
export const MODE_HINTS = { image: "Preferred result: an image.", video: "Preferred result: a video." };
export function checkKey(key) {
  if (typeof key !== "string" || !/^[\w-]{8,200}$/.test(key)) throw new UserError("Missing request key.");
  return key;
}
function checkUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {}
  throw new UserError("Attachments need a full link that starts with https://");
}
function toPart(a) {
  if (a.kind === "frame") {
    if (typeof a.artifactId !== "string" || !a.artifactId) throw new UserError("That frame isn't available.");
    return { type: "fal.input_artifact", artifact_id: a.artifactId };
  }
  if (a.kind === "image") return { type: "input_image", image_url: checkUrl(a.url) };
  return { type: "input_file", file_url: checkUrl(a.url), ...(a.mime ? { mime_type: a.mime } : {}) };
}
export function toAgentRequest(body) {
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  if (!text) throw new UserError("Describe what you want first.");
  if (text.length > MAX_TEXT) throw new UserError(`Keep requests under ${MAX_TEXT} characters.`);
  if (attachments.length > MAX_ATTACHMENTS) throw new UserError(`Attach up to ${MAX_ATTACHMENTS} items at a time.`);
  if (body.aspect && !ASPECTS.has(body.aspect)) throw new UserError("Unknown shape.");
  if (body.mode && !Object.hasOwn(MODE_HINTS, body.mode)) throw new UserError("Choose image or video.");
  const overrides = {
    ...(body.aspect ? { preferences: { aspect_ratio: body.aspect } } : {}),
    ...(body.review ? { reviewBeforeGenerating: true } : {}),
  };
  return {
    input: [
      {
        role: "user",
        content: [
          { type: "input_text", text },
          ...(body.mode ? [{ type: "input_text", text: MODE_HINTS[body.mode] }] : []),
          ...attachments.map(toPart),
        ],
      },
    ],
    ...(body.conversation ? { conversation: openHandle("conversation", body.conversation) } : {}),
    fal: {
      on_ambiguity: "ask",
      ...(Object.keys(overrides).length ? { generation_settings_overrides: overrides } : {}),
    },
  };
}

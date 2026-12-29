/** Checks what the browser sent and turns it into a fal Agent request. */
import { CREATE_MODELS, DEFAULT_MODEL } from "../../shared/models.js";
import { openHandle, UserError } from "./errors.js";
import { asksForVideo, modelNote } from "./guard.js";
const ASPECTS = new Set(["1:1", "16:9", "9:16", "4:3", "3:4"]);
export const MAX_ATTACHMENTS = 8;
export const MAX_TEXT = 8000;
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
  if (asksForVideo(text))
    throw new UserError("Canvas makes and edits images only for now. Describe a still image instead.");
  const model = body.model || DEFAULT_MODEL;
  if (!CREATE_MODELS.some((m) => m.id === model)) throw new UserError("That model isn't available.");
  const overrides = {
    preferredModels: { "text-to-image": model },
    ...(body.aspect ? { preferences: { aspect_ratio: body.aspect } } : {}),
    ...(body.review ? { reviewBeforeGenerating: true } : {}),
  };
  return {
    input: [
      {
        role: "user",
        content: [
          { type: "input_text", text },
          { type: "input_text", text: modelNote(model) },
          ...attachments.map(toPart),
        ],
      },
    ],
    ...(body.conversation ? { conversation: openHandle("conversation", body.conversation) } : {}),
    fal: {
      on_ambiguity: "ask",
      generation_settings_overrides: overrides,
    },
  };
}

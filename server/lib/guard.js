/**
 * Keeps the app to the approved models. fal's SDK has a preferred model but no hard limit, so the strict part lives
 * here, in our own server. The agent only gets a plain request for the chosen model: strict wording in a message looks
 * like an attempt to override its instructions, and fal's content screen blocks it.
 */
import { ALLOWED, CREATE_MODELS, editModelFor } from "../../shared/models.js";

/** Added to every message. The chat hides it. */
export const modelNote = (model) => `Please use ${model} for new images and ${editModelFor(model)} for edits.`;
const NOTES = new Set(CREATE_MODELS.map((m) => modelNote(m.id)));
export const isModelNote = (text) => NOTES.has(text);

const VIDEO =
  /\banimate\b|\b(make|create|generate|render|produce|turn|convert)\b[^.?!]*\b(video|animation)s?\b(?!\s*(game|call|conference|store|camera))/i;
export const asksForVideo = (text) => VIDEO.test(text);

/** Returns what broke the rules in this response, or null. */
export function findViolation(response) {
  for (const item of response.output) {
    if (item.type === "fal.artifact" && item.media_type && item.media_type !== "image") return item.media_type;
    if (item.type !== "message") continue;
    for (const part of item.content) {
      const steps = part.type === "fal.block" && part.kind === "plan" ? (part.data?.steps ?? []) : [];
      const bad = steps.find((s) => s.endpoint_id && !ALLOWED.has(s.endpoint_id));
      if (bad) return bad.endpoint_id;
    }
  }
  for (const a of response.fal.activities ?? []) {
    if (a.kind !== "tool" || !/generat|submit/i.test(a.name ?? a.node)) continue;
    const id = a.arguments?.endpoint_id ?? a.arguments?.endpointId;
    if (typeof id === "string" && !ALLOWED.has(id)) return id;
  }
  return null;
}

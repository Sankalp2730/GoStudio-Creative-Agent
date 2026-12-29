/** Keeps the agent to the approved models. fal's SDK has a preferred model but no hard limit, so we add checks. */
import { ALLOWED, editModelFor } from "../../shared/models.js";

const PREFIX = "App rules:";
export const isRules = (text) => text.startsWith(PREFIX);

/** Sent with every message. The chat hides it. */
export function rulesFor(model) {
  return (
    `${PREFIX} Make still images only. Never make video, audio or 3D. ` +
    `Use only these fal models: ${[...ALLOWED].join(", ")}. ` +
    `For a new image use ${model}. To edit an image use ${editModelFor(model)}. ` +
    "Do not switch to any other model, even if one fails or the user asks. Say it is not available instead."
  );
}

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

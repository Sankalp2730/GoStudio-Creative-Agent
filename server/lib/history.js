/** Rebuilds a chat from the items fal saved. fal is the only database this app has. */
import { MODE_HINTS } from "./request.js";

const hints = new Set(Object.values(MODE_HINTS));

function readInput(input) {
  if (typeof input === "string") return { text: input, attachments: [] };
  const texts = [];
  const attachments = [];
  for (const part of input[0]?.content ?? []) {
    if (part.type === "input_text" && hints.has(part.text)) continue;
    else if (part.type === "input_text") texts.push(part.text);
    else if (part.type === "input_image")
      attachments.push({ kind: "image", url: part.image_url, name: nameOf(part.image_url) });
    else if (part.type === "input_file") {
      const family = part.mime_type?.split("/")[0];
      const kind = family === "image" || family === "video" || family === "audio" ? family : "file";
      attachments.push({ kind, url: part.file_url, name: nameOf(part.file_url), mime: part.mime_type });
    } else
      // The frame number, preview and media type are filled in by the browser, which has the whole thread.
      attachments.push({ kind: "frame", artifactId: part.artifact_id, frame: 0, url: "", media: "", name: "" });
  }
  return { text: texts.join("\n"), attachments };
}
export function nameOf(url) {
  try {
    return decodeURIComponent(new URL(url).pathname.split("/").pop() || "") || new URL(url).hostname;
  } catch {
    return "attachment";
  }
}
export function toTurns(items) {
  const turns = [];
  const byResponse = new Map();
  for (const item of [...items].sort((a, b) => a.sequence_number - b.sequence_number)) {
    if (item.type === "input") {
      const turn = { ...readInput(item.input), output: [], responseId: item.response_id };
      turns.push(turn);
      if (item.response_id) byResponse.set(item.response_id, turn);
    } else if (item.type === "output") {
      // An input can be saved before it has a response ID, so fall back to the latest turn.
      const turn = (item.response_id && byResponse.get(item.response_id)) || turns.at(-1);
      if (!turn) continue;
      turn.responseId ??= item.response_id;
      if (item.response_id) byResponse.set(item.response_id, turn);
      const existing = turn.output.findIndex((o) => o.id === item.item.id);
      if (existing >= 0) turn.output[existing] = item.item;
      else turn.output.push(item.item);
    }
  }
  return turns;
}

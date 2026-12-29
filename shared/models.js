/**
 * The only fal models this app may use. The key it was built for allows these six and no video,
 * so the picker, the server checks and the live check all read this one list.
 */
export const CREATE_MODELS = [
  { id: "google/nano-banana-2.1", label: "Nano Banana 2.1", hint: "all-rounder" },
  { id: "openai/gpt-image-2", label: "GPT Image 2", hint: "best for text" },
  { id: "fal-ai/flux/dev", label: "FLUX dev", hint: "detailed" },
  { id: "fal-ai/flux/schnell", label: "FLUX schnell", hint: "fastest drafts" },
];
export const EDIT_MODELS = ["google/nano-banana-2.1/edit", "openai/gpt-image-2/edit"];
export const DEFAULT_MODEL = CREATE_MODELS[0].id;
export const ALLOWED = new Set([...CREATE_MODELS.map((m) => m.id), ...EDIT_MODELS]);

/** FLUX has no approved edit model, so its edits go to Nano Banana. */
export const editModelFor = (id) => (ALLOWED.has(`${id}/edit`) ? `${id}/edit` : EDIT_MODELS[0]);

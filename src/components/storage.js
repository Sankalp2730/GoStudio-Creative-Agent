/** This browser's list of chats. The chats stay on fal; only signed handles and labels are kept here. */
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "");
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
export const store = {
  chats: () => read("canvas.chats", []),
  saveChats: (chats) => write("canvas.chats", chats.slice(0, 200)),
  active: () => read("canvas.active", null),
  saveActive: (id) => write("canvas.active", id),
  pending: () => read("canvas.pending", null),
  savePending: (p) => write("canvas.pending", p),
  answer: (inputId) => read(`canvas.answer.${inputId}`, null),
  saveAnswer: (inputId, a) => write(`canvas.answer.${inputId}`, a),
};

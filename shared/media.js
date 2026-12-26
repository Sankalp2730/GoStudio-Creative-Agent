/** fal's single-request upload limit. Bigger files need its multipart flow (Version 2). */
export const MAX_UPLOAD_BYTES = 90 * 1024 * 1024;
const EXT = {
  png: ["image", "image/png"],
  jpg: ["image", "image/jpeg"],
  jpeg: ["image", "image/jpeg"],
  webp: ["image", "image/webp"],
  gif: ["image", "image/gif"],
  avif: ["image", "image/avif"],
  mp4: ["video", "video/mp4"],
  mov: ["video", "video/quicktime"],
  webm: ["video", "video/webm"],
  mp3: ["audio", "audio/mpeg"],
  wav: ["audio", "audio/wav"],
  m4a: ["audio", "audio/mp4"],
};
/** Guess what a pasted link is from its extension. Unknown links go to the agent as a plain file. */
export function fromUrl(raw) {
  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const name = url.pathname.split("/").pop() || url.hostname;
  const known = EXT[name.split(".").pop()?.toLowerCase() ?? ""];
  return { kind: known?.[0] ?? "file", mime: known?.[1], url: url.href, name };
}
export function mediaOf(a) {
  const files = a.files ?? [];
  const poster = files.find((f) => /thumb|poster|preview/i.test(f.role))?.url;
  const main = files.find((f) => !/thumb|poster|preview/i.test(f.role)) ?? files[0];
  if (!main) return null;
  const family = main.mime_type.split("/")[0];
  const type = a.media_type ?? (family === "image" || family === "video" || family === "audio" ? family : "file");
  return { type, url: main.url, poster };
}
/** "make frame 2 warmer" means frame 2, even if the person never clicked it. */
export function frameNumbersIn(text) {
  return [...new Set([...text.matchAll(/\bframes?\s+#?(\d{1,3})\b/gi)].map((m) => Number(m[1])))];
}

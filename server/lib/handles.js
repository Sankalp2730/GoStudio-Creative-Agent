/**
 * Privacy without a login or database.
 *
 * Every visitor shares one FAL_KEY, so fal would happily return anyone's chat to anyone who knew its ID.
 * The browser therefore only holds signed handles ("<id>~<signature>"). The server refuses any handle it
 * did not sign, so you can only open chats your own browser started.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { resolveFalCredentials } from "./credentials.js";
function secret() {
  const base = process.env.APP_SECRET || resolveFalCredentials() || (process.env.FAL_DEMO === "1" ? "demo" : "");
  if (!base) throw new Error("Set FAL_KEY (or FAL_KEY_ID + FAL_KEY_SECRET), or APP_SECRET, before signing handles");
  return `canvas-handles:${base}`;
}
function sign(kind, id) {
  return createHmac("sha256", secret()).update(`${kind}:${id}`).digest("base64url").slice(0, 32);
}
export function toHandle(kind, id) {
  return `${id}~${sign(kind, id)}`;
}
/** Returns the raw ID, or null when the handle was not issued by this server. */
export function fromHandle(kind, handle) {
  if (typeof handle !== "string") return null;
  const cut = handle.lastIndexOf("~");
  if (cut < 1) return null;
  const id = handle.slice(0, cut);
  const given = Buffer.from(handle.slice(cut + 1));
  const expected = Buffer.from(sign(kind, id));
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

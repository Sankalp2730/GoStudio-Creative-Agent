/**
 * Resolve fal credentials from the environment without ever logging them.
 * The Agent SDK accepts FAL_KEY, or the FAL_KEY_ID + FAL_KEY_SECRET pair.
 * Some users paste the complete Authorization header; strip its prefix so the
 * SDK can add the header itself.
 */
export function resolveFalCredentials(env = process.env) {
  const raw = typeof env.FAL_KEY === "string" ? env.FAL_KEY.trim() : "";
  if (raw) {
    let value = raw.replace(/^FAL_KEY\s*=\s*/i, "").trim();
    value = value.replace(/^(["'])([\s\S]*)\1$/, "$2").trim();
    value = value.replace(/^Authorization\s*:\s*Key\s+/i, "");
    value = value.replace(/^Key\s+/i, "");
    return value.replace(/^(["'])([\s\S]*)\1$/, "$2").trim();
  }

  const id = typeof env.FAL_KEY_ID === "string" ? env.FAL_KEY_ID.trim() : "";
  const secret = typeof env.FAL_KEY_SECRET === "string" ? env.FAL_KEY_SECRET.trim() : "";
  return id && secret ? `${id}:${secret}` : "";
}

export function falCredentialSource(env = process.env) {
  if (typeof env.FAL_KEY === "string" && env.FAL_KEY.trim()) return "FAL_KEY";
  if (env.FAL_KEY_ID?.trim() && env.FAL_KEY_SECRET?.trim()) return "FAL_KEY_ID + FAL_KEY_SECRET";
  return null;
}

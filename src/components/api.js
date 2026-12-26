export class RequestFailed extends Error {
  retryable;
  status;
  constructor(message, retryable, status) {
    super(message);
    this.retryable = retryable;
    this.status = status;
  }
}
async function call(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new RequestFailed("The connection dropped. Check your internet, then retry.", true, 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error;
    throw new RequestFailed(e?.message ?? "Something went wrong. Retry in a moment.", e?.retryable ?? true, res.status);
  }
  return data;
}
const at = (handle) => encodeURIComponent(handle);
export const api = {
  session: () => call("/api/session"),
  unlock: (code) => call("/api/session", "POST", { code }),
  send: (body) => call("/api/messages", "POST", body),
  answer: (id, body) => call(`/api/responses/${at(id)}/answer`, "POST", body),
  cancel: (id) => call(`/api/responses/${at(id)}/cancel`, "POST"),
  open: (id) => call(`/api/conversations/${at(id)}`),
  cost: (id) => call(`/api/conversations/${at(id)}?cost=1`),
  remove: (id) => call(`/api/conversations/${at(id)}`, "DELETE"),
  async upload(file) {
    const { uploadUrl, fileUrl } = await call("/api/uploads", "POST", {
      name: file.name,
      mime: file.type,
      size: file.size,
    });
    const res = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } }).catch(
      () => null,
    );
    if (!res?.ok) throw new RequestFailed("The upload didn't finish. Try again.", true, 0);
    return fileUrl;
  },
  /** Watch a response. EventSource reconnects by itself, and each reconnect starts with a full snapshot. */
  watch(id, on) {
    const source = new EventSource(`/api/responses/${at(id)}/stream`);
    source.addEventListener("snapshot", (e) => on.snapshot(JSON.parse(e.data)));
    source.addEventListener("end", () => source.close());
    source.addEventListener("problem", (e) => {
      source.close();
      on.lost(JSON.parse(e.data).message);
    });
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) on.lost("Lost the live connection.");
    };
    return () => source.close();
  },
};

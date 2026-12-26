/** All chat state. One rule keeps it simple: a response is always replaced by the newest full snapshot. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { frameNumbersIn, mediaOf } from "../../shared/media.js";
import { api } from "./api.js";
import { store } from "./storage.js";
const STOPPED = new Set(["completed", "incomplete", "failed", "cancelled"]);
export const isWorking = (t) =>
  Boolean(
    t &&
    (t.sending ||
      (t.response &&
        !STOPPED.has(t.response.status) &&
        t.response.phase !== "waiting_for_input" &&
        !t.response.stuckAnswer)),
  );
export const isWaiting = (t) =>
  Boolean(
    t?.response &&
    !STOPPED.has(t.response.status) &&
    (t.response.phase === "waiting_for_input" || t.response.stuckAnswer),
  );
export function useStudio() {
  const [session, setSession] = useState(null);
  const [chats, setChats] = useState([]);
  const [chat, setChat] = useState(null);
  const [turns, setTurns] = useState([]);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState(null);
  const [cost, setCost] = useState(null);
  const stopWatching = useRef(() => {});
  /** Goes up whenever a different chat is shown, so late replies for the old one are ignored. */
  const view = useRef(0);
  const patch = useCallback(
    (key, change) => setTurns((all) => all.map((t) => (t.key === key ? { ...t, ...change } : t))),
    [],
  );
  const updateChats = useCallback(
    (change) =>
      setChats(() => {
        const next = change(store.chats());
        store.saveChats(next);
        return next;
      }),
    [],
  );
  const receive = useCallback(
    (key, s) => {
      setTurns((all) =>
        all.map((t) => {
          if (t.key !== key) return t;
          // A reconnect can briefly replay an older picture.
          if (t.response?.id === s.id && t.response.seq > s.seq) return t;
          return { ...t, response: s, output: s.output, lost: undefined };
        }),
      );
      const latest = s.output
        .filter((o) => o.type === "fal.artifact")
        .map(mediaOf)
        .filter(Boolean)
        .at(-1);
      if (latest)
        updateChats((all) =>
          all.map((c) =>
            c.id === s.conversation
              ? { ...c, thumb: latest.poster ?? latest.url, thumbType: latest.poster ? "image" : latest.type }
              : c,
          ),
        );
      if (STOPPED.has(s.status))
        api.cost(s.conversation).then(
          (r) => setCost(r.costUsd),
          () => {},
        );
    },
    [updateChats],
  );
  const watch = useCallback(
    (key, s) => {
      stopWatching.current();
      if (STOPPED.has(s.status) || s.phase === "waiting_for_input" || s.stuckAnswer) return;
      stopWatching.current = api.watch(s.id, {
        snapshot: (next) => receive(key, next),
        lost: (message) => patch(key, { lost: message }),
      });
    },
    [patch, receive],
  );
  const submit = useCallback(
    async (turnKey, body) => {
      const mine = view.current;
      store.savePending({ body, at: Date.now() });
      patch(turnKey, { sending: true, sendError: undefined });
      try {
        const accepted = await api.send(body);
        store.savePending(null);
        updateChats((all) => {
          const old = all.find((c) => c.id === accepted.conversation);
          return [
            { ...old, id: accepted.conversation, title: old?.title ?? body.text.slice(0, 80), at: Date.now() },
            ...all.filter((c) => c.id !== accepted.conversation),
          ];
        });
        if (mine !== view.current) return;
        setChat(accepted.conversation);
        store.saveActive(accepted.conversation);
        patch(turnKey, { sending: false });
        receive(turnKey, accepted);
        watch(turnKey, accepted);
      } catch (e) {
        const err = e;
        if (!err.retryable) store.savePending(null);
        patch(turnKey, { sending: false, sendError: { message: err.message, retryable: err.retryable ?? true, body } });
      }
    },
    [patch, receive, updateChats, watch],
  );
  const open = useCallback(
    async (id) => {
      const mine = ++view.current;
      stopWatching.current();
      setChat(id);
      store.saveActive(id);
      setTurns([]);
      setCost(null);
      setOpenError(null);
      setOpening(true);
      try {
        const data = await api.open(id);
        if (mine !== view.current) return;
        const next = data.turns.map((t, i) => ({
          key: `h${mine}-${i}`,
          text: t.text,
          attachments: t.attachments,
          output: t.response?.output ?? t.output,
          response: t.response,
          startedAt: Date.now(),
        }));
        setTurns(next);
        setCost(data.costUsd);
        const last = next.at(-1);
        if (last?.response) watch(last.key, last.response);
      } catch (e) {
        if (mine === view.current) setOpenError(e.message);
      } finally {
        if (mine === view.current) setOpening(false);
      }
    },
    [watch],
  );
  const startNew = useCallback(() => {
    view.current++;
    stopWatching.current();
    setChat(null);
    store.saveActive(null);
    setTurns([]);
    setCost(null);
    setOpenError(null);
    setOpening(false);
  }, []);
  const boot = useCallback(async () => {
    let s;
    try {
      s = await api.session();
    } catch {
      s = { locked: false, demo: false, configured: true };
    }
    setSession(s);
    setChats(store.chats());
    if (s.locked || !s.configured) return;
    const pending = store.pending();
    const active = pending ? (pending.body.conversation ?? null) : store.active();
    if (active) await open(active);
    if (pending) {
      // The page closed before fal confirmed. The same key makes retrying safe either way.
      setTurns((all) => [
        ...all,
        {
          key: pending.body.key,
          text: pending.body.text,
          attachments: pending.body.attachments,
          output: [],
          response: null,
          startedAt: Date.now(),
          sendError: {
            message: "This request was interrupted before fal confirmed it. Retrying won't charge you twice.",
            retryable: true,
            body: pending.body,
          },
        },
      ]);
    }
  }, [open]);
  useEffect(() => {
    void boot();
    return () => stopWatching.current();
  }, [boot]);
  /** Every image, video or sound in the chat, numbered in the order it was made. */
  const frames = useMemo(() => {
    const map = new Map();
    for (const t of turns)
      for (const o of t.output) {
        const media = o.type === "fal.artifact" ? mediaOf(o) : null;
        if (media && o.type === "fal.artifact" && !map.has(o.id))
          map.set(o.id, { n: map.size + 1, artifact: o, media });
      }
    return map;
  }, [turns]);
  const send = useCallback(
    (draft) => {
      // Typing "frame 2" attaches frame 2, so the agent gets the picture and not just the words.
      const attachments = [...draft.attachments];
      for (const n of frameNumbersIn(draft.text)) {
        const f = [...frames.values()].find((x) => x.n === n);
        if (f && !attachments.some((a) => a.kind === "frame" && a.artifactId === f.artifact.id))
          attachments.push(toAttachment(f));
      }
      const body = {
        ...draft,
        attachments: attachments.slice(0, 8),
        key: crypto.randomUUID(),
        ...(chat ? { conversation: chat } : {}),
      };
      setTurns((all) => [
        ...all.map((t) => (t.sendError ? { ...t, sendError: { ...t.sendError, retryable: false } } : t)),
        {
          key: body.key,
          text: body.text,
          attachments: body.attachments,
          output: [],
          response: null,
          startedAt: Date.now(),
          sending: true,
        },
      ]);
      void submit(body.key, body);
    },
    [chat, frames, submit],
  );
  const answer = useCallback(
    async (turn, inputId, value) => {
      // null means "send the saved answer again": fal needs the identical body and key.
      const body = value ? { key: crypto.randomUUID(), inputId, answer: value } : store.answer(inputId);
      if (!body)
        throw new Error("The saved answer isn't in this browser any more. Stop this request and send it again.");
      store.saveAnswer(inputId, body);
      const next = await api.answer(turn.response.id, body);
      if (!next.stuckAnswer) store.saveAnswer(inputId, null);
      receive(turn.key, next);
      watch(turn.key, next);
    },
    [receive, watch],
  );
  const cancel = useCallback(
    async (turn) => {
      if (!turn.response) return;
      try {
        const next = await api.cancel(turn.response.id);
        receive(turn.key, next);
        watch(turn.key, next);
      } catch (e) {
        patch(turn.key, { lost: `Couldn't stop it: ${e.message}` });
      }
    },
    [patch, receive, watch],
  );
  const remove = useCallback(
    async (id) => {
      await api.remove(id).catch((e) => {
        if (e.status !== 404) throw e;
      });
      updateChats((all) => all.filter((c) => c.id !== id));
      if (id === chat) startNew();
    },
    [chat, startNew, updateChats],
  );
  return {
    session,
    chats,
    chat,
    turns,
    frames,
    opening,
    openError,
    cost,
    open,
    startNew,
    send,
    answer,
    cancel,
    remove,
    boot,
    retry: (t) => t.sendError && submit(t.key, t.sendError.body),
    reconnect: (t) => {
      if (t.response) {
        patch(t.key, { lost: undefined });
        watch(t.key, t.response);
      }
    },
  };
}
export function toAttachment(f) {
  return {
    kind: "frame",
    artifactId: f.artifact.id,
    frame: f.n,
    url: f.media.poster ?? f.media.url,
    media: f.media.poster ? "image" : f.media.type,
    name: `Frame ${f.n}`,
  };
}

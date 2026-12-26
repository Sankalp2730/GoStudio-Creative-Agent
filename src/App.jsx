import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, Clapperboard, Image as ImageIcon, Link2, LoaderCircle, MessageSquarePlus, Plus, Sparkles, X } from 'lucide-react';

const STORAGE_KEY = 'creative-studio-conversations-v1';
const starters = [
  { title: 'Editorial product image', mode: 'image', prompt: 'A premium editorial product photograph of a matte black perfume bottle on sculptural stone, warm directional studio light, subtle reflections, luxury art direction.' },
  { title: 'Cinematic travel film', mode: 'video', prompt: 'A cinematic aerial video drifting over the Amalfi coastline at golden hour, gentle camera movement, shimmering sea, atmospheric and photorealistic.' },
  { title: 'Dreamlike landscape', mode: 'image', prompt: 'A surreal landscape with enormous translucent flowers growing through misty mountains at sunrise, painterly realism, delicate pastel palette.' }
];

const uid = () => crypto.randomUUID();
const readHistory = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
};
const newConversation = () => ({ id: uid(), title: 'New creation', updatedAt: Date.now(), messages: [] });

async function readSSE(response, onEvent) {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  if (!response.body) throw new Error('The server did not return a response stream.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() || '';
    for (const block of blocks) {
      const name = block.match(/^event: (.+)$/m)?.[1];
      const data = block.match(/^data: (.+)$/m)?.[1];
      if (name && data) onEvent(name, JSON.parse(data));
    }
  }
}

function toAssets(snapshot) {
  return (snapshot.artifacts || []).flatMap((artifact) =>
    (artifact.files || []).map((file) => ({
      id: artifact.id, url: file.url, mimeType: file.mimeType, role: file.role
    }))
  );
}

function snapshotStatus(snapshot) {
  if (snapshot.phase === 'waiting_for_input') return 'waiting';
  if (['completed', 'failed', 'incomplete', 'cancelled'].includes(snapshot.status)) return 'complete';
  return 'working';
}

export default function App() {
  const [chats, setChats] = useState(readHistory);
  const [activeId, setActiveId] = useState(() => readHistory()[0]?.id || null);
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState('image');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [showReference, setShowReference] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);
  const [answers, setAnswers] = useState({});
  const bottomRef = useRef(null);

  const active = chats.find((chat) => chat.id === activeId) || null;
  const messages = active?.messages || [];
  const sortedChats = useMemo(() => [...chats].sort((a, b) => b.updatedAt - a.updatedAt), [chats]);

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(chats)), [chats]);
  useEffect(() => {
    let cancelled = false;

    const checkHealth = async () => {
      try {
        const response = await fetch('/api/health');
        if (!response.ok) {
          throw new Error(`Health check failed (${response.status})`);
        }
        const data = await response.json();
        if (!cancelled) setHealth(data);
      } catch (error) {
        console.error('Health check failed:', error);
        if (!cancelled) setHealth({ ok: false });
      }
    };

    checkHealth();

    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), [messages, progress]);

  const updateChat = (id, updater) => setChats((items) => items.map((item) => item.id === id ? updater(item) : item));
  const startNew = () => {
    const chat = newConversation();
    setChats((items) => [chat, ...items]);
    setActiveId(chat.id);
    setPrompt(''); setReferenceUrl(''); setShowReference(false); setError('');
  };

  const applySnapshot = (chatId, messageId, snapshot) => {
    const assets = toAssets(snapshot);
    const status = snapshotStatus(snapshot);
    updateChat(chatId, (chat) => ({
      ...chat,
      updatedAt: Date.now(),
      agentConversationId: snapshot.conversationId || chat.agentConversationId,
      messages: chat.messages.map((message) => message.id === messageId ? {
        ...message,
        text: snapshot.text || (status === 'waiting' ? 'I need one detail before continuing.' : message.text),
        status,
        responseId: snapshot.responseId || message.responseId,
        pendingInputs: snapshot.pendingInputs || [],
        artifacts: assets.length ? assets : message.artifacts || [],
        error: snapshot.error?.message || null
      } : message)
    }));
    setProgress(snapshot.phase === 'queued' ? 'Queued with fal Agent…'
      : snapshot.phase === 'waiting_for_input' ? 'Waiting for your answer…'
      : snapshot.phase === 'finished' ? 'Finishing your result…' : 'fal Agent is working…');
  };

  const submit = async (preset) => {
    const text = (preset?.prompt ?? prompt).trim();
    const selectedMode = preset?.mode || mode;
    if (!text || busy) return;
    let chat = active;
    if (!chat) {
      chat = newConversation();
      setChats((items) => [chat, ...items]);
      setActiveId(chat.id);
    }
    const chatId = chat.id;
    const userMessage = { id: uid(), role: 'user', text, mode: selectedMode, createdAt: Date.now() };
    const botMessage = { id: uid(), role: 'assistant', text: 'Planning your creation…', status: 'working', createdAt: Date.now(), originalPrompt: text, originalMode: selectedMode };
    updateChat(chatId, (item) => ({
      ...item,
      title: item.messages.length ? item.title : text.slice(0, 36) + (text.length > 36 ? '…' : ''),
      updatedAt: Date.now(),
      messages: [...item.messages, userMessage, botMessage]
    }));
    setPrompt(''); setError(''); setBusy(true); setProgress('Connecting to fal Agent…');
    let latest = null;
    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: text, mode: selectedMode, referenceUrl,
          conversationId: chat.agentConversationId || null
        })
      });
      await readSSE(response, (name, payload) => {
        if (name === 'agent') setProgress(payload.message || 'Working…');
        if (name === 'snapshot') {
          latest = payload;
          applySnapshot(chatId, botMessage.id, payload);
        }
        if (name === 'failure') throw new Error(payload.message);
      });
      if (!latest) throw new Error('The Agent stream ended before a response was received.');
      if (latest.status === 'failed') throw new Error(latest.error?.message || 'fal Agent could not complete this task.');
      if (latest.status === 'incomplete') throw new Error(latest.error?.message || 'The task stopped before completion.');
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      updateChat(chatId, (item) => ({
        ...item,
        messages: item.messages.map((m) => m.id === botMessage.id ? { ...m, status: 'error', error: err.message, text: 'I could not complete that request.' } : m)
      }));
    } finally {
      setBusy(false); setProgress(''); setReferenceUrl(''); setShowReference(false);
    }
  };

  const answerInput = async (message, request, answer) => {
    if (!message.responseId || busy) return;
    setBusy(true); setError(''); setProgress('Sending your answer…');
    try {
      const response = await fetch('/api/agent/answer', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          responseId: message.responseId,
          inputRequestId: request.id || request.input_request_id,
          answer
        })
      });
      await readSSE(response, (name, payload) => {
        if (name === 'snapshot') applySnapshot(activeId, message.id, payload);
        if (name === 'failure') throw new Error(payload.message);
      });
    } catch (err) { setError(err.message || 'Could not submit your answer.'); }
    finally { setBusy(false); setProgress(''); }
  };

  const recover = async (message) => {
    if (!message.responseId || busy) return;
    setBusy(true); setError(''); setProgress('Recovering the Agent response…');
    try {
      const response = await fetch('/api/agent/recover', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ responseId: message.responseId })
      });
      await readSSE(response, (name, payload) => {
        if (name === 'snapshot') applySnapshot(activeId, message.id, payload);
        if (name === 'failure') throw new Error(payload.message);
      });
    } catch (err) { setError(err.message || 'Could not recover the task.'); }
    finally { setBusy(false); setProgress(''); }
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Sparkles size={18} /></span><span>canvas<span className="brand-dot">.</span></span></div>
      <button className="new-button" onClick={startNew}><Plus size={17} /> New creation</button>
      <div className="side-caption">WORKSPACE</div>
      <div className="workspace-item"><Sparkles size={15} /> Creative studio</div>
      <div className="side-caption recents">RECENTS <span>{chats.length}</span></div>
      <div className="history">
        {sortedChats.map((chat) => <button key={chat.id} className={chat.id === activeId ? 'history-item active' : 'history-item'} onClick={() => { setActiveId(chat.id); setError(''); }}>
          <MessageSquarePlus size={14} /><span>{chat.title}</span>
        </button>)}
        {!chats.length && <p className="empty-history">Your creations will appear here.</p>}
      </div>
      <div className="connection">
        <span className={health?.falConfigured ? 'status-light on' : 'status-light'} />
        <div><strong>fal connection</strong><small>{health?.falConfigured ? 'API key configured' : 'API key required'}</small></div>
        <a href="https://fal.ai/dashboard/keys" target="_blank" rel="noreferrer">↗</a>
      </div>
    </aside>

    <main className="main">
      <header className="topbar"><div><span>Workspace</span><i>/</i><strong>Creative studio</strong></div><span className="powered">✦ Powered by fal</span></header>
      <section className="thread">
        {!messages.length ? <div className="welcome">
          <div className="welcome-icon"><Sparkles size={24} /></div>
          <div className="eyebrow">YOUR CREATIVE PARTNER</div>
          <h1>Imagine it.<br /><em>Bring it to life.</em></h1>
          <p>Turn your ideas into striking images and cinematic video. Describe what you have in mind and let the Agent handle the creative workflow.</p>
          <div className="starter-grid">{starters.map((item) => <button className="starter-card" key={item.title} onClick={() => { setMode(item.mode); setPrompt(item.prompt); }}>
            <span>{item.mode === 'video' ? <Clapperboard size={17} /> : <ImageIcon size={17} />}</span><strong>{item.title}</strong><small>Use this idea <ArrowUp size={12} /></small>
          </button>)}</div>
        </div> : <div className="message-list">
          {messages.map((message) => <article key={message.id} className={message.role === 'user' ? 'message user' : 'message assistant'}>
            {message.role === 'user' ? <><div className="bubble">{message.text}</div><small>{message.mode === 'video' ? 'Video' : 'Image'} request</small></> : <>
              <div className="assistant-heading"><span className="assistant-mark"><Sparkles size={13} /></span><strong>Canvas</strong><small>{message.status === 'waiting' ? 'Needs your input' : message.status === 'error' ? 'Failed' : message.status === 'complete' ? 'Finished' : 'Working'}</small></div>
              <p className="assistant-text">{message.text}</p>
              {message.status === 'working' && <div className="progress-card"><LoaderCircle className="spin" size={18} /><div><strong>{progress || 'Working on your creation'}</strong><small>fal Agent is processing your request</small></div></div>}
              {(message.status === 'working' || message.status === 'waiting') && message.responseId && !busy && <button className="quiet-button" onClick={() => recover(message)}>Resume / refresh task</button>}
              {message.status === 'error' && <div className="error-card"><strong>Generation failed</strong><span>{message.error}</span><button onClick={() => submit({ prompt: message.originalPrompt, mode: message.originalMode })}>Try again</button></div>}
              {message.pendingInputs?.map((request, index) => {
                const questions = request.questions || request.input?.questions || [];
                const approval = request.kind === 'approval' || request.type === 'approval' || request.approval;
                const requestKey = message.id + ':' + (request.id || index);
                return <div className="input-card" key={requestKey}>
                  <strong>{approval ? 'Approval needed' : 'A quick clarification'}</strong>
                  <p>{request.prompt || request.text || request.title || 'The Agent needs your input.'}</p>
                  {approval ? <div className="actions">
                    <button disabled={busy} onClick={() => answerInput(message, request, { kind: 'approval', decision: 'approve' })}>Approve</button>
                    <button className="secondary" disabled={busy} onClick={() => answerInput(message, request, { kind: 'approval', decision: 'reject' })}>Reject</button>
                  </div> : <>
                    {questions.map((question, qIndex) => {
                      const qid = question.id || question.question_id || String(qIndex);
                      const key = requestKey + ':' + qid;
                      const options = question.options || [];
                      return <label className="question" key={key}>{question.text || question.prompt || question.question || 'Please clarify'}
                        {options.length ? <select value={answers[key] || ''} onChange={(e) => setAnswers((v) => ({ ...v, [key]: e.target.value }))}>
                          <option value="">Choose an option…</option>{options.map((option) => <option key={option.id || option.option_id} value={option.id || option.option_id}>{option.label || option.text || option.title}</option>)}
                        </select> : <input value={answers[key] || ''} onChange={(e) => setAnswers((v) => ({ ...v, [key]: e.target.value }))} placeholder="Type your answer…" />}
                      </label>;
                    })}
                    <button disabled={busy || !questions.length || questions.some((q, i) => !answers[requestKey + ':' + (q.id || q.question_id || String(i))]?.trim())} onClick={() => {
                      const payload = questions.map((q, i) => {
                        const id = q.id || q.question_id;
                        const value = answers[requestKey + ':' + (id || String(i))];
                        return q.options?.length ? { question_id: id, selected_option_ids: [value] } : { question_id: id, text: value };
                      });
                      answerInput(message, request, { kind: 'answers', answers: payload });
                    }}>Continue</button>
                  </>}
                </div>;
              })}
              {message.artifacts?.map((asset, index) => asset.url && <div className="asset" key={asset.id + ':' + index}>
                <div className="asset-label"><Check size={13} /> GENERATED MEDIA</div>
                {asset.mimeType?.startsWith('video/') || /\.mp4($|\?)/i.test(asset.url)
                  ? <video src={asset.url} controls playsInline />
                  : asset.mimeType?.startsWith('image/') || /\.(png|jpe?g|webp|gif)($|\?)/i.test(asset.url)
                    ? <img src={asset.url} alt="Generated creative result" />
                    : <a href={asset.url} target="_blank" rel="noreferrer">Open generated file ↗</a>}
                <a className="asset-link" href={asset.url} target="_blank" rel="noreferrer" download>Open / save result ↗</a>
              </div>)}
            </>}</article>)}
          <div ref={bottomRef} />
        </div>}
      </section>

      <footer className="composer-wrap">
        {error && <div className="global-error"><span>{error}</span><button onClick={() => setError('')}><X size={14} /></button></div>}
        <div className="composer">
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} placeholder="Describe what you want to create…" disabled={busy} rows={2} />
          {showReference && <div className="reference-row"><Link2 size={15} /><input value={referenceUrl} onChange={(e) => setReferenceUrl(e.target.value)} placeholder="Paste a public reference URL" /><button onClick={() => { setShowReference(false); setReferenceUrl(''); }}><X size={14} /></button></div>}
          <div className="composer-bottom">
            <div className="composer-options">
              <button className={mode === 'image' ? 'mode active' : 'mode'} disabled={busy} onClick={() => setMode('image')}><ImageIcon size={15} /> Image</button>
              <button className={mode === 'video' ? 'mode active' : 'mode'} disabled={busy} onClick={() => setMode('video')}><Clapperboard size={15} /> Video</button>
              <button className={showReference ? 'reference active' : 'reference'} disabled={busy} onClick={() => setShowReference((v) => !v)}><Link2 size={14} /> Reference URL</button>
            </div>
            <button className="send" disabled={!prompt.trim() || busy} onClick={() => submit()} aria-label="Send prompt">{busy ? <LoaderCircle className="spin" size={18} /> : <ArrowUp size={18} />}</button>
          </div>
        </div>
        <small className="disclaimer">AI-generated results may vary. Review outputs before using them commercially.</small>
      </footer>
    </main>
  </div>;
}

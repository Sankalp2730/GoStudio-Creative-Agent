import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createFalClient } from '@fal-ai/client';

const app = express();
const PORT = Number(process.env.PORT || 8787);
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Keep the fal key on the server. Never expose FAL_KEY to Vite/browser code.
const agent = createFalClient().agent;

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    falConfigured: Boolean(process.env.FAL_KEY),
    sdk: 'fal-agent-sdk-alpha'
  });
});

function sendEvent(res, event, payload) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function publicSnapshot(response) {
  return {
    responseId: response.id,
    status: response.status,
    phase: response.fal?.phase ?? null,
    conversationId: response.fal?.conversation_id ?? null,
    sequenceNumber: response.fal?.sequence_number ?? null,
    text: response.output_text ?? '',
    artifacts: (response.artifacts ?? []).map((artifact) => ({
      id: artifact.id,
      type: artifact.type ?? 'media',
      files: (artifact.files ?? []).map((file) => ({
        url: file.url,
        mimeType: file.mime_type ?? file.content_type ?? '',
        role: file.role ?? ''
      }))
    })),
    pendingInputs: response.pending_inputs ?? [],
    error: response.error ?? null
  };
}

function makeAgentInput(prompt, mode, referenceUrl) {
  const intent = mode === 'video'
    ? `Create a video based on this brief: ${prompt.trim()}`
    : `Create an image based on this brief: ${prompt.trim()}`;
  if (!referenceUrl?.trim()) return intent;
  return [{
    role: 'user',
    content: [{
      type: 'input_text',
      text: `${intent}\nUse this URL as reference context where possible: ${referenceUrl.trim()}`
    }]
  }];
}

function openEventStream(req, res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  let disconnected = false;
  res.on('close', () => { disconnected = true; });
  return {
    emit: (event, payload) => {
      if (!disconnected) sendEvent(res, event, payload);
    },
    close: () => { if (!disconnected) res.end(); }
  };
}

async function streamResponse(res, responseId, initialSnapshot = null) {
  const stream = openEventStream(null, res);
  try {
    if (initialSnapshot) stream.emit('snapshot', publicSnapshot(initialSnapshot));
    for await (const snapshot of agent.responses.stream(responseId, {
      timeoutMs: 10 * 60 * 1000,
      maxReconnects: 5
    })) {
      stream.emit('snapshot', publicSnapshot(snapshot));
    }
    stream.emit('done', { message: 'Agent response stream finished.' });
  } catch (error) {
    stream.emit('failure', { message: error?.message || 'The fal Agent request failed.' });
  } finally {
    stream.close();
  }
}

app.post('/api/agent', async (req, res) => {
  if (!process.env.FAL_KEY) {
    return res.status(503).json({
      error: 'FAL_KEY is missing. Add an API key with the AGENT permission preset to .env, then restart the server.'
    });
  }
  const { prompt, mode = 'image', referenceUrl = '', conversationId = null } = req.body ?? {};
  if (typeof prompt !== 'string' || prompt.trim().length < 4) {
    return res.status(400).json({ error: 'Please enter a descriptive creative brief (at least 4 characters).' });
  }
  if (!['image', 'video'].includes(mode)) {
    return res.status(400).json({ error: 'Unsupported generation type.' });
  }
  if (referenceUrl && !/^https?:\/\//i.test(referenceUrl)) {
    return res.status(400).json({ error: 'Reference URLs must start with http:// or https://.' });
  }

  const stream = openEventStream(req, res);
  try {
    stream.emit('agent', { message: 'Planning your creative request with fal Agent…' });
    const request = {
      input: makeAgentInput(prompt, mode, referenceUrl),
      'fal.on_ambiguity': 'ask'
    };
    if (conversationId) request.conversation = conversationId;

    for await (const snapshot of agent.stream(request, {
      timeoutMs: 10 * 60 * 1000,
      maxReconnects: 5
    })) {
      stream.emit('snapshot', publicSnapshot(snapshot));
    }
    stream.emit('done', { message: 'Agent response stream finished.' });
  } catch (error) {
    stream.emit('failure', { message: error?.message || 'The fal Agent request failed.' });
  } finally {
    stream.close();
  }
});

app.post('/api/agent/answer', async (req, res) => {
  if (!process.env.FAL_KEY) return res.status(503).json({ error: 'FAL_KEY is missing.' });
  const { responseId, inputRequestId, answer } = req.body ?? {};
  if (!responseId || !inputRequestId || !answer || typeof answer !== 'object') {
    return res.status(400).json({ error: 'responseId, inputRequestId, and answer are required.' });
  }
  const stream = openEventStream(req, res);
  try {
    const accepted = await agent.responses.answer(responseId, {
      input_request_id: inputRequestId,
      answer
    });
    stream.emit('snapshot', publicSnapshot(accepted));
    for await (const snapshot of agent.responses.stream(responseId, {
      timeoutMs: 10 * 60 * 1000,
      maxReconnects: 5
    })) {
      stream.emit('snapshot', publicSnapshot(snapshot));
    }
    stream.emit('done', { message: 'Agent response stream finished.' });
  } catch (error) {
    stream.emit('failure', { message: error?.message || 'Could not submit the answer to fal Agent.' });
  } finally {
    stream.close();
  }
});

app.post('/api/agent/recover', async (req, res) => {
  if (!process.env.FAL_KEY) return res.status(503).json({ error: 'FAL_KEY is missing.' });
  const { responseId } = req.body ?? {};
  if (!responseId) return res.status(400).json({ error: 'responseId is required.' });
  const stream = openEventStream(req, res);
  try {
    const current = await agent.responses.retrieve(responseId);
    stream.emit('snapshot', publicSnapshot(current));
    if (!['completed', 'failed', 'incomplete', 'cancelled'].includes(current.status)
        && current.fal?.phase !== 'waiting_for_input') {
      for await (const snapshot of agent.responses.stream(responseId, {
        timeoutMs: 10 * 60 * 1000,
        maxReconnects: 5
      })) {
        stream.emit('snapshot', publicSnapshot(snapshot));
      }
    }
    stream.emit('done', { message: 'Recovery stream finished.' });
  } catch (error) {
    stream.emit('failure', { message: error?.message || 'Could not recover the Agent response.' });
  } finally {
    stream.close();
  }
});

app.use(express.static('dist'));
app.get('*', (_req, res) => {
  res.sendFile(new URL('../dist/index.html', import.meta.url).pathname);
});

app.listen(PORT, () => {
  console.log(`Creative Studio API listening on http://localhost:${PORT}`);
  if (!process.env.FAL_KEY) {
    console.warn('FAL_KEY is not configured. Add an AGENT-scoped key before using the Agent.');
  }
});

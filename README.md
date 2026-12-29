# Canvas: an AI creative agent

Describe an image in a chat. An agent built on the [fal Agent SDK](https://fal.ai/docs/documentation/agent/sdk) makes it, and you keep editing it in the same conversation.

Every result gets a **frame number**. Click Edit, or just type "make frame 2 warmer".

## Version 1: what is live

1. **Chat to image.** Type a request, watch the agent work, get the result in the thread.
2. **Live progress.** Replies appear as they are written, and each running job has its own progress card. You can stop at any time.
3. **Edit what you made.** Edit and Download on each result. Mentioning a frame number attaches that frame.
4. **Bring your own media.** Upload, paste or drag in photos, or attach a link.
5. **Model choice.** Four image models with plain hints. Edits go to a matching edit model.
6. **Questions and approvals.** The agent's questions appear as tappable choices. "Ask me first" makes it wait for a yes before spending credit.
7. **Past chats.** Reopen, continue or delete. A refresh in the middle of a run picks up where it was.
8. **Failures you can act on.** Clear messages, and a Retry that cannot pay for the same request twice.

## Version 2: what comes next, in order

1. **Video.** The biggest gap for users. The assignment key allows images only, so Version 1 leaves it out.
2. **User login.** Chats follow you to another device; today the list lives in one browser.
3. **Per-person spending limits.** Needed before this can be opened to the public without an access code.
4. **Saved skills.** Turn a look you like into a one-click recipe, so repeat work stays consistent.
5. **Media library.** Find a picture without remembering which chat it came from.
6. **Editable plans.** Change the steps of a longer job before it runs.
7. **Audio and 3D as first-class results.** Audio already plays and 3D can be downloaded, but there is no 3D preview.

## Approved models

The app may use only these six fal models. The list lives in `shared/models.js`.

- **Create:** `google/nano-banana-2.1` (default), `openai/gpt-image-2`, `fal-ai/flux/dev`, `fal-ai/flux/schnell`
- **Edit:** `google/nano-banana-2.1/edit`, `openai/gpt-image-2/edit`

The SDK offers a preferred model but no hard limit, so the app adds four checks: the server accepts only models on the list, refuses video requests before they reach fal, asks the agent for the chosen model with every message, and cancels a run if it sees any other model. The last check depends on what fal reports while a run is being watched, so it is a safety net and not a guarantee.

## Testing

- `npm test` and demo mode cover the full flow through the real fal Agent SDK, against a local stand-in for fal's servers.
- `npm run check:fal -- --full` tests live fal: it makes one image, edits it, and lists the models used.

## Run it

You need Node.js 22.22 or later.

```bash
git clone https://github.com/Sankalp2730/GoStudio-Creative-Agent.git
cd GoStudio-Creative-Agent
npm install
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
```

### Get a fal key

The key needs the **AGENT** permission preset; any other key gets a 403. If the [dashboard](https://fal.ai/dashboard/keys) does not list AGENT, create the key with fal's official command-line tool (needs Python):

```bash
python -m pip install --upgrade fal
python -m fal auth login
python -m fal keys create --preset AGENT --desc canvas
```

Put the value it prints in `.env` after `FAL_KEY=`, without the quotes. The account also needs a little credit. Then:

```bash
npm run check:fal        # free: tells you whether the key can use the Agent
npm run dev              # http://localhost:5173
```

**No key?** `npm run demo` runs the whole app at http://localhost:8787 with sample media and spends nothing.

| Variable | Required | What it does |
| --- | --- | --- |
| `FAL_KEY` | Yes, except in demo mode | Used only on the server. Never sent to the browser. `FAL_KEY_ID` and `FAL_KEY_SECRET` also work as a pair. |
| `ACCESS_CODE` | Before sharing a public link | Visitors must enter it, because every generation spends your credit. |
| `APP_SECRET` | No | Signs the chat links kept in each browser. Without it they are derived from `FAL_KEY`, so changing the key hides old chats. |
| `PORT` | No | Server port. The default is 8787. |

| Command | What it does |
| --- | --- |
| `npm test` | Tests the server logic through the real SDK, against the demo backend |
| `npm run check:fal -- --generate` | Makes one real image and lists the model used. Uses a little credit. |
| `npm run check:fal -- --full` | Also edits that image. |
| `npm run build`, then `npm start` | Production: one server for the page and the API, on port 8787 |

To deploy, use any host that runs a Node server. Build with `npm ci --include=dev && npm run build`, start with `npm start`, and set `FAL_KEY`, `ACCESS_CODE` and `APP_SECRET`.

## How it works

```
Browser ── POST /api/messages ──────────► responses.create     starts the work, returns at once
        ── GET  /api/responses/:id/stream ► responses.stream    full snapshots over SSE
        ── POST /api/responses/:id/answer ► responses.answer    questions and approvals
        ── POST /api/responses/:id/cancel ► responses.cancel
        ── GET  /api/conversations/:id ───► conversations.items  rebuilds a past chat
        ── POST /api/uploads ─► one-time address, then the file goes straight to fal storage
```

- **Starting and watching are separate requests.** If the connection drops, the browser reconnects to the same response. Nothing runs again.
- **Snapshots replace, never append.** The SDK sends the full state each time, so the interface draws the newest one.
- **Each send has an idempotency key**, saved in the browser before the request leaves. Retrying with the same key returns the original run.
- **No database.** fal stores the conversations. The browser stores signed handles, and the server refuses any ID it did not sign, so visitors sharing one key cannot open each other's chats.
- **Demo mode replaces only `fetch`** underneath the real SDK, so tests cover the SDK's own parsing and streaming too.

| Path | What is there |
| --- | --- |
| `server/index.js` | Every route |
| `server/lib/` | fal client, signed handles, request checks, model guard, history, errors, demo backend |
| `src/components/useStudio.js` | All chat state |
| `src/components/` | Thread, frames, questions, composer, sidebar |
| `shared/models.js` | The approved models |
| `shared/media.js` | Media rules used by both sides |

## Known limits

- The SDK is pinned to exactly `1.11.0-alpha.4`. The later `1.11.0-alpha.6` and `1.11.0` releases do not include the `agent` client, so do not upgrade it.
- `server/lib/fal.js` asks fal's storage service for an upload address directly, the same call the SDK makes internally. That avoids sending large files through this server, but it is not a documented endpoint.
- Uploads are limited to 90 MB each. Clearing browser data clears the chat list.
- The cost shown is what fal has recorded for media. It can lag behind.

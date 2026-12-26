# Creative Studio AI

**GoStudio Product Engineering Intern assignment — prototype**

This repository contains a React/Vite creative chat UI and an Express backend using the fal Agent SDK alpha. Users can request image/video generation, watch Agent response snapshots, answer pending questions, approve/reject requested actions, and revisit browser-saved conversations.

## Version 1
- Prompt-first creative chat for image/video generation.
- fal Agent SDK alpha orchestration with streamed response updates.
- Question and approval response flow.
- Browser history with Agent conversation and response IDs.
- Public reference URL field, progress/error states, and generated output cards/player.

## Version 2
- Upload image/video assets and edit them through the Agent's media workflow.
- Cross-device history, accounts, and cloud asset library.
- Advanced plan editing, model preferences, saved skills, audio, and 3D.

## Stack
React 18, Vite, Node.js, Express, `@fal-ai/client@1.11.0-alpha.4`, Server-Sent Events, localStorage.

## Requirements
- Node.js **22.22 or later** (see `.nvmrc`).
- npm.
- fal account and API key with **AGENT** permission preset.

## Setup

```bash
npm install
cp .env.example .env
```

Add your key to `.env`:

```env
FAL_KEY=your_fal_api_key_here
PORT=8787
```

Run development mode:

```bash
npm run dev
```

Open http://localhost:5173.

Production:

```bash
npm run build
npm start
```

## Environment variables
| Variable | Required | Description |
|---|---|---|
| `FAL_KEY` | Yes | Server-only fal API key; never expose it to Vite/browser code. |
| `PORT` | No | Express server port; defaults to 8787. |

## Implementation notes
- Agent calls run from the server; the browser does not receive the API key.
- Server-Sent Events forward Agent response snapshots to the chat UI.
- Agent conversation IDs and response IDs are stored in localStorage for prototype history/recovery.
- The reference URL field supplies user-provided context; this prototype does not upload local files.

## Validation status
Syntax checks passed for the JavaScript/JSX source. Dependency installation, production build, and live image/video/question/approval/recovery flows are **not yet verified** in the preparation environment (it has Node.js 22.16, below the required 22.22). Verify those flows using Node.js 22.22+ and a real AGENT-scoped key before describing the app as fully tested.

## Assignment and write-up
See [`WRITEUP.md`](./WRITEUP.md) for the one-page product rationale and Version 1/Version 2 trade-offs. See [`NOTION_PAGE_CONTENT.md`](./NOTION_PAGE_CONTENT.md) for the prepared Notion reference text.

## Submission
GoStudio assignment: careers@email.gostudio.ai.

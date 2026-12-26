# Creative Studio AI

**GoStudio Product Engineering Intern assignment — working prototype (live fal integration still needs credentialed testing).**

A conversational creative workspace built with React, Vite, Express, and the **fal Agent SDK for JavaScript/TypeScript**. A user describes an image or video they want, sees the Agent's response snapshots, answers clarification/approval requests, and receives media artifacts in the chat.

## Version 1 — shipped scope

- Prompt-first chat for image and video requests.
- fal Agent SDK alpha orchestration using `createFalClient().agent`.
- Live response snapshots streamed to the browser using Server-Sent Events.
- Agent questions and approval requests, with answer/continue actions.
- Conversation continuity using the Agent conversation ID.
- Browser-local conversation history, including response IDs for recovery.
- Public reference URL field passed as text context to the Agent.
- Clear missing-key, validation, and request-failure states.
- Image previews, video player, and links to open generated artifacts.

## Version 2 — next priorities

1. Direct image/video uploads and reference-based editing using the Agent SDK's typed media inputs.
2. Server-side history and accounts for cross-device creative projects.
3. Advanced plan editing, checkpoints, and explicit final-artifact selection.
4. Model preferences, generation settings, and saved skills.
5. Asset collections and a reusable media library.
6. Audio and 3D workflows.

## Tech stack

- React 18 + Vite
- Node.js + Express
- `@fal-ai/client@1.11.0-alpha.4` (pinned to the version specified in fal's Agent SDK Quickstart)
- Server-Sent Events (SSE)
- Browser `localStorage` for prototype history

## Requirements

- **Node.js 22.22 or later** (see `.nvmrc`)
- npm
- fal account and an API key created with the **AGENT permission preset**

## Setup

```bash
npm install
cp .env.example .env
```

Set your fal key in `.env`:

```env
FAL_KEY=your_fal_api_key_here
PORT=8787
```

Start the development server and frontend:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Build and run production:

```bash
npm run build
npm start
```

The Express server serves the built `dist` directory after the production build.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `FAL_KEY` | Yes | Server-only fal Agent API key. Never expose this key in browser/Vite code. |
| `PORT` | No | Express API port; defaults to `8787`. |

## Architecture and behavior

1. The browser posts the prompt, selected media preference, optional reference URL, and existing Agent conversation ID to `POST /api/agent`.
2. The server uses `agent.stream()` and emits complete response snapshots to the browser over SSE.
3. The browser stores the Agent conversation ID, response IDs, pending inputs, and artifact URLs in local history.
4. Pending questions and approvals are sent to `POST /api/agent/answer`, which calls `agent.responses.answer()` and resumes observation of the same response.
5. Interrupted tasks can be re-read with `POST /api/agent/recover`, which calls `responses.retrieve()` and `responses.stream()`.

All fal requests run on the server. The frontend never receives `FAL_KEY`.

**Reference URL limitation:** the URL input is currently passed as textual context to the Agent. Local photo/video file uploads and direct media editing are Version 2, not implemented in this release.

## Validation status

- Repository source and configuration are committed.
- The server uses the fal Agent SDK alpha API documented for Node.js 22.22+.
- Syntax checks have passed for the JavaScript/JSX sources prepared in the workspace.
- A GitHub Actions workflow runs the production build on Node.js 22.22.
- **Not yet verified in a live fal account:** dependency install/build in this preparation environment, image/video generation, clarification/approval round-trips, and recovery. Complete those checks with Node.js 22.22+ and a real AGENT-scoped key before describing this as fully tested.

## Product write-up

See [WRITEUP.md](./WRITEUP.md) for the one-page product rationale, user problems, feature prioritisation, time allocation, Version 1/Version 2 trade-offs, learnings, and outstanding validation.

## Official fal references

- [Agent SDK overview](https://fal.ai/docs/documentation/agent/sdk)
- [Agent SDK Quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart)
- [Client configuration](https://fal.ai/docs/documentation/agent/sdk/configuration)
- [Responses and recovery](https://fal.ai/docs/documentation/agent/sdk/responses)
- [Questions and approvals](https://fal.ai/docs/documentation/agent/sdk/inputs)
- [Media and costs](https://fal.ai/docs/documentation/agent/sdk/media)
- [fal API keys](https://fal.ai/dashboard/keys)

## Submission

GoStudio assignment: careers@email.gostudio.ai.

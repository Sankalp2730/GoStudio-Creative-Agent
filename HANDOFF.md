# GoStudio Creative Agent — Project Handoff

**Prepared:** 26 December 2026  
**Repository:** https://github.com/Sankalp2730/GoStudio-Creative-Agent  
**Assignment:** GoStudio Product Engineering Intern — AI creative agent

## What this project is

A conversational creative web application. A user describes an image or video in natural language, the server sends the brief to fal Agent, progress snapshots are streamed back into the conversation, and returned media artifacts are displayed in the chat.

## Current implementation

- React 18 + Vite frontend.
- Node.js + Express backend.
- fal Agent SDK alpha through `@fal-ai/client@1.11.0-alpha.4`.
- Server-Sent Events (SSE) for Agent progress snapshots.
- Prompt composer with Image and Video modes.
- Reference URL field (currently passed to the Agent as textual context; it is not a true file-upload flow).
- Browser-local conversation history using `localStorage`.
- Agent conversation IDs and response IDs are retained for continuity and recovery.
- Clarification and approval input UI.
- Image preview, video player, and artifact links.
- Environment key is read only by the server through `.env`.

## Work completed so far

1. Created the public GitHub repository and committed the application source.
2. Added README setup instructions and a one-page product write-up.
3. Integrated the fal Agent SDK alpha rather than calling a hard-coded image endpoint.
4. Added Express endpoints for health, Agent prompt streaming, answering pending Agent inputs, and response recovery.
5. Added GitHub Actions validation using Node.js 22.22.0: install dependencies, check server syntax, and build the frontend.
6. Diagnosed a blank-screen runtime crash from the browser Console. The health-check `useEffect` had an expression-bodied callback returning the Promise from `fetch(...).then(...)`. React interpreted that Promise as an effect cleanup and reported `destroy is not a function`.
7. Fixed the health-check effect to call an inner asynchronous function and return only a synchronous cleanup function. The fix is committed to `main`.

## Important status distinction

**The project build and server syntax checks have passed in GitHub Actions on the earlier CI run.** A new CI run was started after the React fix. The React fix should resolve the Console error shown in the supplied screenshot, but it still needs to be pulled into the local Windows working copy and confirmed in the browser.

**Live fal Agent generation has not yet been verified end to end.** A green “API key configured” indicator means the server sees a non-empty `FAL_KEY`; it does not prove that the key is valid or that the Agent request completes. Image/video generation, clarification answers, approvals, and recovery remain manual tests.

## Run locally on Windows (PowerShell)

From the project folder:

```powershell
node -v
npm -v
git pull origin main
npm install
```

Make sure Node.js is version 22.22.0 or later. Create `.env` from the example if it does not exist:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` so it contains:

```env
FAL_KEY=your_actual_fal_agent_key
PORT=8787
```

The fal key must use the **AGENT permission preset**. Keep it in the local `.env` only; do not paste it into chat, screenshots, source files, or GitHub.

Start the app:

```powershell
npm run dev
```

Open http://localhost:5173. Keep the terminal running while you use the app. Stop the dev servers with Ctrl+C.

## Expected local services

- Vite frontend: http://localhost:5173
- Express API: http://localhost:8787
- Frontend `/api` requests are proxied to the Express API by Vite.

## V1 scope

- Prompt-first image/video chat.
- fal Agent orchestration.
- Streaming progress and artifacts in the same conversation.
- Clarifications and approval actions.
- Conversation continuity and browser-local history.
- Reference URL passed as textual context.
- Clear error and recovery paths.

## V2 scope

1. Direct photo/video uploads and typed media inputs for reference-based editing.
2. Server-side history and user accounts for cross-device projects.
3. Agent plan editing, checkpoints, and final-artifact selection.
4. Model, aspect-ratio, duration, and quality controls.
5. Saved skills and reusable creative recipes.
6. Media library and asset collections.
7. Audio and 3D workflows.

## Known limitations / items not to overclaim

- Do not claim live generation has passed until real image and video requests have succeeded with the user's fal key.
- The reference URL field is textual context only; it is not a complete upload/edit feature.
- Conversation history is local to the browser and is not synchronized across devices.
- No public deployment or demo video has been created yet.
- Do not commit `.env` or any secret key.

## Submission

Required deliverables are the public Git repository, README, and one-page write-up. Optional deliverables are a 3–5 minute demo video and a deployed link. Submission email from the assignment: careers@email.gostudio.ai. Confirm the assignment's exact deadline from the original email before sending.

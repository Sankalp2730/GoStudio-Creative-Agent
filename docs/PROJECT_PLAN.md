# GoStudio — AI Creative Agent Project Plan

**Role:** Product Engineering Intern  
**Project:** Canvas — Creative Studio AI  
**Repository:** https://github.com/Sankalp2730/GoStudio-Creative-Agent  
**Planning reference:** Notion workspace page titled “GoStudio — AI Creative Agent Assignment”.

## Product goal

Build a conversational AI creative web app where a user describes an image or video goal, a fal Agent interprets the request, asks clarifying questions when required, generates media, and returns progress and results inside the same conversation.

## V1 delivery scope

1. fal Agent SDK alpha orchestration using the official JavaScript client.
2. Prompt-first conversation UI with Image and Video modes.
3. Server-Sent Events carrying Agent response snapshots to the frontend.
4. Progress and result display in the conversation thread.
5. Clarification and approval UI to handle Agent input requests.
6. Browser-local conversation history and continuation using Agent conversation IDs.
7. Response IDs retained for recovery using retrieve/stream methods.
8. Public reference URL context passed to the Agent as text.
9. Image previews, video player and artifact links.
10. Clear API configuration and failure states.

## V2 priorities

1. Direct image/video uploads and typed media references for editing.
2. Server-side history and user accounts for cross-device access.
3. Agent plan editing, workflow checkpoints, and final artifact selection.
4. Model and generation controls.
5. Saved skills and reusable workflows.
6. Media library and asset collections.
7. Audio and 3D generation.

## Time allocation (10 hours)

| Area | Planned effort | Reason |
|---|---:|---|
| Chat layout and prompt composer | 2 hours | Make the first action obvious |
| fal Agent SDK orchestration and SSE stream | 3 hours | Deliver the core prompt-to-media loop |
| Progress states and result cards/player | 2 hours | Make asynchronous work understandable |
| Conversation history and reference URL | 1 hour | Add continuity without a database |
| Error handling, docs and manual verification | 2 hours | Make the prototype reviewable |

## Architecture

- Frontend: React 18 + Vite.
- Backend: Node.js + Express.
- fal integration: `@fal-ai/client@1.11.0-alpha.4`, server-side.
- Streaming: Server-Sent Events.
- History: browser localStorage.
- Secret: `FAL_KEY` remains in the server's local environment and is never sent to frontend code.

### Main API routes

- `GET /api/health`: checks server status and whether a non-empty key is configured.
- `POST /api/agent`: submits a user prompt and streams Agent snapshots.
- `POST /api/agent/answer`: submits an answer to a pending Agent question or approval and resumes observation.
- `POST /api/agent/recover`: retrieves a response by response ID and resumes streaming when appropriate.

## Product reasoning and deliberate cuts

The key first-time-user loop is: describe the result, choose Image or Video, see the Agent work, and receive the output in the same conversation. Live progress is important because generation takes time. Questions and approvals let the Agent clarify rather than guess. Browser history enables returning to recent creative tasks without adding account/database work.

The first release intentionally avoids true local media uploads, login/database, advanced model pickers, saved skills, audio and 3D. A public reference URL is currently sent as textual context; this should not be described as full media upload or editing.

## Implementation and validation status (26 Dec 2026)

- [x] Public GitHub repository created and verified: https://github.com/Sankalp2730/GoStudio-Creative-Agent
- [x] README created with setup, environment variables, V1/V2 and limitations.
- [x] One-page product write-up created.
- [x] fal Agent SDK alpha integration committed.
- [x] Windows setup guide and manual test checklist added.
- [x] React health-check effect runtime bug diagnosed from the browser Console and fixed in `src/App.jsx`; fix committed to `main`.
- [x] CI has passed on an earlier commit: dependency install, server syntax check and Vite production build.
- [ ] Confirm the CI run triggered by the React fix completes successfully.
- [ ] Pull latest `main` into local Windows working copy.
- [ ] Confirm the blank screen is gone and no React runtime errors remain.
- [ ] Verify live image generation with a real AGENT-scoped key.
- [ ] Verify live video generation.
- [ ] Verify progress, clarification, approval, conversation continuation and recovery.
- [ ] Record demo video (optional).
- [ ] Deploy a public live link (optional).
- [ ] Email required deliverables to careers@email.gostudio.ai within the deadline.

## Original assignment essentials

- Build a basic working prototype first: the user types a request, sees the Agent work and receives an image or video.
- The conversation should feel agentic. The Agent should ask questions as needed and show its progress and results in the thread.
- Users should be able to bring their own media/URLs and return to past conversations; in this implementation, true local media upload is deferred to V2 and only URL text context is currently included.
- Use JavaScript or TypeScript and fal Agent SDK alpha.
- Work within approximately 1–2 days.
- Required: public Git repository, README with setup/run steps, one-page write-up.
- Optional: 3–5 minute demo video and deployed link.
- Reviewer evaluates user perspective, prioritisation, execution and trade-offs.
- Submission contact: careers@email.gostudio.ai.

## Official references

- https://fal.ai/agent
- https://fal.ai/docs/documentation/agent/sdk
- https://fal.ai/docs/documentation/agent/sdk/quickstart
- https://fal.ai/docs/documentation/agent/sdk/configuration
- https://fal.ai/docs/documentation/agent/sdk/responses
- https://fal.ai/docs/documentation/agent/sdk/inputs
- https://fal.ai/docs/documentation/agent/sdk/media
- https://fal.ai/dashboard/keys
- https://pollo.ai/agent
- https://www.youtube.com/watch?v=EmZKGE_HUyI

## Important final note

A green “API key configured” indicator only confirms that the server sees a non-empty `FAL_KEY`. It does not prove the key is valid or that remote generation works. Do not claim the live image/video and Agent interaction paths are tested until the checklist is completed using a real fal key with the AGENT permission preset.

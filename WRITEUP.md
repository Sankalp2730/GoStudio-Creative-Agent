# Canvas — Product Engineering Write-up

## Version 1 — what I chose to ship

- **fal Agent SDK alpha:** the Agent interprets the creative brief and selects the workflow rather than the application hard-coding one model endpoint.
- **Prompt-first image/video chat:** a first-time user describes the desired outcome and selects a preferred output type.
- **Live Agent progress:** complete response snapshots appear in the conversation while work is running.
- **Clarifications and approvals:** pending input requests are shown in the chat and can be answered before the Agent continues.
- **Conversation continuity:** follow-up requests reuse the Agent conversation ID; browser history stores response IDs for recovery.
- **Reference URL context:** users can provide a public URL as text context.
- **Response recovery and errors:** a saved response ID can be retrieved and streamed again after a disconnect; failures are visible.

## Version 2 — what I would build next

1. Direct photo/video uploads and editing using typed Agent media inputs.
2. Server-side history and accounts for cross-device creative projects.
3. Advanced plan editing, checkpoints, and final-artifact selection.
4. Model preferences and generation controls.
5. Saved skills and reusable workflows.
6. Media library and collections.
7. Audio and 3D generation.

## User problems and product judgement

People creating visual content often need to understand model names, switch between separate tools, and wait without knowing whether a generation is progressing. I focused on one simple loop: describe the desired result, choose image or video, see the Agent work, and receive media in the same conversation. Live progress reduces uncertainty during asynchronous tasks. Clarifications and approvals let the Agent ask the user rather than guessing. Browser history makes it possible to return to earlier creative work without adding the scope of accounts and a database.

## Time and trade-offs

The planned 10-hour allocation is: chat/composer and results layout (2h), Agent SDK server integration and streaming (3h), question/approval and recovery interactions (1h), history and reference URL context (1h), and error handling, documentation, and manual checks (3h). This fits the assignment's one-to-two-day budget. I deferred local media upload/editing, cloud history/accounts, plan editing, advanced settings, saved skills, audio, and 3D because each introduces extra product or integration surface before the first prompt-to-result workflow is verified.

## What I learned

The key product decision was to protect the core conversational loop from feature creep. I also learned to keep provider credentials server-side, stream complete response snapshots rather than only a spinner, and persist response identifiers so an interrupted task can be inspected without creating duplicate work.

## Implementation status and remaining verification

The source uses React, Vite, Express, the fal Agent SDK alpha (`@fal-ai/client@1.11.0-alpha.4`), Server-Sent Events, and browser local storage. The SDK version is pinned to the version named in fal's Agent SDK Quickstart. The app uses `createFalClient().agent`, `agent.stream()`, `agent.responses.answer()`, `agent.responses.retrieve()`, and `agent.responses.stream()` for the prompt, progress, input, and recovery paths. fal's current quickstart specifies Node.js 22.22 or later and an API key with the AGENT permission preset. The preparation environment is Node.js 22.16, so dependency installation and the production build have not been validated there. A GitHub Actions build check is included to run on Node.js 22.22; live generation, clarification, approval, and recovery scenarios still require a real AGENT-scoped key.

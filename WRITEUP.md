# Canvas — Product Engineering Write-up

## Version 1 — what I chose to ship

- **fal Agent SDK alpha:** the agent interprets the creative brief and selects the generation workflow instead of hard-coding a separate image and video model endpoint.
- **Prompt-first image/video chat:** lets a first-time user describe the desired outcome and indicate the preferred output type.
- **Live Agent progress:** streams full response snapshots into the thread so users can see work progressing.
- **Clarifications and approvals:** pending input requests are presented in the chat and can be answered before the Agent continues.
- **Conversation continuity:** follow-up requests reuse the Agent conversation ID; chat history is stored locally.
- **Reference URL context:** gives the Agent a source to consider while planning the task.
- **Response recovery and errors:** response IDs can be reloaded after a disconnect; failures are shown clearly.

## Version 2 — what I would pick up next

1. **Direct photo/video uploads and editing:** upload local files to fal and pass typed media references to the Agent.
2. **Server-side history and accounts:** make creative projects available across devices.
3. **Advanced plan editing:** let users reorder steps, pin models, and manage approval checkpoints.
4. **Model preferences and generation controls:** expose options only when they help users.
5. **Saved skills:** make repeatable creative workflows one click.
6. **Media library and collections:** organize and reuse generated outputs.
7. **Audio and 3D workflows:** broaden the product after image/video is dependable.

## User problems and product judgement

People creating visual content often have to understand model names, move between separate image and video tools, and wait without knowing whether a generation is progressing. I focused on one simple loop: describe the desired result, choose image or video, see progress, and receive the output in the same conversation. I prioritised visible progress because generation is asynchronous, and history because users need to return to their creative work. I kept the reference URL input lightweight rather than claiming to support true file-based editing.

## Time and trade-offs

The proposed 10-hour allocation is: chat and composer (2h), server-side provider integration (3h), progress/result rendering (2h), history and reference URL (1h), then error handling, documentation, and manual verification (2h). This fits one focused working day and leaves the remainder of the 1–2 day budget for Agent SDK integration and test fixes. I cut uploads/editing, native agent questions/approvals, login/database, model selection, saved skills, audio, and 3D from Version 1 because implementing them before the core flow works would increase delivery risk.

## What I learned

The most important product decision was to protect the core loop from feature creep. A small interface that sends a prompt to a real model and returns a result is more useful than a broad mockup with unfinished controls. I also learned to keep provider secrets on the server, stream long-running task status to the UI, and separate provider orchestration from the conversation interface so the integration can evolve.

## Implementation status and remaining verification

The current prototype uses React, Vite, Express, the server-side fal Agent SDK alpha (`@fal-ai/client@1.11.0-alpha.4`), Server-Sent Events, and browser local storage. The Agent SDK integration uses `createFalClient().agent`, `agent.stream()` for progress, `responses.answer()` for pending questions/approvals, and `responses.retrieve()` / `responses.stream()` for recovery. The SDK documentation currently requires Node.js 22.22 or later and an API key with the AGENT permission preset. The project source is updated to that documented API and pins the alpha version. The current preparation environment has Node.js 22.16.0; dependency installation timed out, so the UI build and live fal run are not yet verified. Before submission, install Node.js 22.22+, run `npm install` and `npm run build`, then test an image, a video, a clarification, an approval, and response recovery with a real AGENT-scoped fal key.

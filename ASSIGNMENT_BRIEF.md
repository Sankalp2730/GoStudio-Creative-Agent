# GoStudio AI Creative Agent — Assignment Brief and Scope Notes

This file is a working summary of the assignment requirements and the product decisions made for this implementation. Refer to the original assignment email for authoritative wording and the exact deadline.

## Assignment goal

Build a conversational AI creative web application, similar in spirit to fal Agent or Pollo Agent. A user describes what they want in plain language; an agent built using the fal Agent SDK creates or edits images and videos, asks follow-up questions when needed, and shows progress and results in the same chat.

## Role and constraints

- Role: Product Engineering Intern.
- Stack: JavaScript or TypeScript with the fal Agent SDK (alpha).
- Time budget: approximately 1–2 days of focused work.
- Submission deadline: within 5 days of receiving the assignment email.
- AI coding tools are allowed, but the applicant must be able to explain every part of the code in a review call.
- Submission contact: careers@email.gostudio.ai.

## Required deliverables

1. A Git repository that is accessible to reviewers.
2. A README with setup steps, required environment-variable names, and instructions to run the app.
3. A one-page write-up explaining the user problem, selected features and why, Version 2 priorities, and learnings.

Optional:
- A 3–5 minute demo video showing the app working end to end.
- A deployed live link, with any login/access instructions.

## How the work is evaluated

- User perspective: a first-time user understands the app and can get a result.
- Prioritisation: the important features are selected and built well.
- Execution: the core flow works end to end and fails gracefully.
- Trade-offs: the time budget is respected and scope cuts are explained.

## Product decisions

The V1 goal is to make the prompt-to-result creative loop clear and agent-led. The interface should not require users to know fal model names or API endpoints. Progress, questions, approvals, and results should appear in the same conversation.

### Version 1

- Natural-language prompt composer.
- Image and Video modes.
- fal Agent SDK alpha orchestration.
- Streamed Agent response snapshots and progress UI.
- Clarification and approval input UI.
- Conversation history stored in browser localStorage.
- Conversation continuity through the Agent conversation ID.
- Response retrieval/streaming for recovery.
- Public reference URL provided as text context.
- Image and video artifact display.

### Version 2

- Direct photo/video uploads and reference-based editing through typed media inputs.
- Server-side persistence and cross-device history/accounts.
- Editable plans, workflow checkpoints, and final-artifact selection.
- Model and generation controls.
- Saved skills and reusable workflows.
- Media library/collections.
- Audio and 3D generation.

## Deliberate Version 1 cuts

- No user login or database.
- No true local file upload for images/videos yet.
- No advanced model picker or quality settings.
- No saved skill catalog.
- No audio or 3D workflows.
- No production deployment in this prototype.

## Product rationale

The assignment asks for working software rather than the largest possible feature list. This implementation prioritises a clear first action, visible progress during asynchronous generation, a single conversation for questions and results, and enough local history to return to recent work. More complex capabilities are deferred until the core loop is verified against a real fal account.

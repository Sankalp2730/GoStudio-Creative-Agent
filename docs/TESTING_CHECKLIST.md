# Manual Testing Checklist

Automated CI verifies dependency installation, server JavaScript syntax, and frontend production build. It does not prove the remote fal Agent workflow succeeds. Complete the manual checks below with a real fal key using the AGENT permission preset.

## A. Startup and UI

- [ ] `npm install` completes without errors.
- [ ] `npm run dev` starts the Express server on port 8787 and Vite on port 5173.
- [ ] http://localhost:5173 renders the Creative Studio interface.
- [ ] Browser Console has no React runtime errors.
- [ ] Sidebar health indicator reflects whether the server sees a configured key.

## B. Image generation

- [ ] Choose Image mode.
- [ ] Enter a detailed image brief.
- [ ] Click Send.
- [ ] A user message and Agent progress state appear.
- [ ] Network tab shows a successful `POST /api/agent`.
- [ ] Agent snapshots arrive over the SSE stream.
- [ ] A generated image artifact is displayed.
- [ ] Artifact link opens/downloads the result.

## C. Video generation

- [ ] Choose Video mode.
- [ ] Submit a video brief.
- [ ] Progress state remains visible while the request runs.
- [ ] A returned video artifact plays in the chat.
- [ ] Artifact link opens/downloads the result.

## D. Agent interaction

- [ ] An ambiguous prompt triggers a clarification request when appropriate.
- [ ] Answering the clarification continues the same response.
- [ ] An Agent approval request displays Approve/Reject controls.
- [ ] Approving or rejecting sends an answer and updates the response.
- [ ] A task can be recovered with its saved response ID after a refresh/disconnect.

## E. Conversation and references

- [ ] A new conversation can be started.
- [ ] Existing recent conversations can be reopened.
- [ ] Refreshing the browser retains local conversation history.
- [ ] A public reference URL is passed as textual context.
- [ ] Do not treat URL context as equivalent to direct local media upload; local uploads are not implemented in V1.

## F. Error handling and security

- [ ] Missing `FAL_KEY` returns a clear configuration error.
- [ ] Invalid or unauthorized API key produces a visible error in the chat.
- [ ] fal quota/billing/API errors are visible and do not leave the UI permanently busy.
- [ ] `FAL_KEY` is never present in browser source, network requests to the frontend, or committed files.
- [ ] `.env` remains untracked and ignored by Git.

## Recording results

For each failed check, record the exact message from:
1. Browser DevTools → Console.
2. Browser DevTools → Network → `/api/agent` → Response.
3. VS Code terminal (Express server output).

Do not include secret key values in screenshots or logs shared with anyone.

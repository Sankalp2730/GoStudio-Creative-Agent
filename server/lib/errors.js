/** Turns failures into plain language, and says whether pressing Retry can help. */
import { fromHandle } from "./handles.js";

/** An error whose message is written for the person using the app. */
export class UserError extends Error {
  constructor(message, status = 400, retryable = false) {
    super(message);
    this.status = status;
    this.retryable = retryable;
  }
}

/** Accepts only IDs this server signed, so visitors can't open each other's chats. */
export function openHandle(kind, handle) {
  const id = fromHandle(kind, handle);
  if (!id) throw new UserError("This chat isn't available in this browser.", 404);
  return id;
}

export function describe(error) {
  const say = (status, message, retryable) => ({ status, message, retryable });
  if (error instanceof UserError) return say(error.status, error.message, error.retryable);
  const status = error?.status;
  if (status === 401)
    return say(
      502,
      "fal rejected the API key (401). Check that you copied the complete, active key into .env; do not include an Authorization: Key prefix.",
      false,
    );
  if (status === 402) return say(502, "The fal account is out of credit. Top it up, then retry.", true);
  if (status === 403 && /locked/i.test(error.message))
    return say(
      502,
      "fal has locked this account, usually because it is out of credit. Add credit at fal.ai/dashboard/billing, then retry.",
      true,
    );
  if (status === 403)
    return say(
      502,
      /AGENT/.test(error.message)
        ? "This fal key can't use the Agent. It needs the AGENT permission preset, which the fal dashboard may not list. See 'Get a fal key' in the README."
        : `fal denied this request: ${error.message}`,
      false,
    );
  if (status === 404) return say(404, "fal no longer has this item.", false);
  if (status === 409)
    return say(409, "This changed while you were looking at it. Reload the chat to see the latest.", false);
  if (status === 429) return say(429, "fal is busy right now. Wait a few seconds, then retry.", true);
  if (status === 400 || status === 422) return say(422, `fal couldn't accept that request: ${error.message}`, false);
  return say(502, "Couldn't reach the agent. Retry when you're ready.", true);
}

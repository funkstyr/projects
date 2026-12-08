// The longest a browser that is never idle makes the work wait.
const IDLE_TIMEOUT_MS = 2000;

// Without requestIdleCallback (Safari): after the current work, once the first paint has had a
// moment.
const FALLBACK_DELAY_MS = 300;

// Runs `callback` once the browser is idle, for work the first paint doesn't need (loading code a
// menu or the agent bridge will want). Returns a cancel.
export function whenIdle(callback: () => void): () => void {
  if (!("requestIdleCallback" in globalThis)) {
    const timer = setTimeout(callback, FALLBACK_DELAY_MS);

    return () => clearTimeout(timer);
  }

  const handle = window.requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS });

  return () => window.cancelIdleCallback(handle);
}

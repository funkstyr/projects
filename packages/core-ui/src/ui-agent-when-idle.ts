import { whenIdle } from "./when-idle";

type StartOptions = { exposeOnWindow?: boolean };

function reportLoadError(error: Error): void {
  console.error("The ui-sdk agent bridge didn't load", error);
}

// Starts the ui-sdk agent bridge (ui-agent.ts) once the browser is idle, so its code (ui-sdk's
// page agent and observer) stays out of the entry chunk and the first paint. ui-sdk's bridge
// finds the components already on the page when it's created, so nothing rendered before is
// missed. Returns a stop: before the start it cancels it, after it unregisters the tools.
export function startUiAgentWhenIdle(options: StartOptions = {}): () => void {
  let stopped = false;
  let stopAgent: (() => void) | undefined;

  const start = async () => {
    const { startUiAgent } = await import("./ui-agent");

    if (!stopped) {
      stopAgent = startUiAgent(options);
    }
  };

  const cancel = whenIdle(() => {
    start().catch(reportLoadError);
  });

  return () => {
    stopped = true;
    cancel();
    stopAgent?.();
  };
}

import type { ReactNode } from "react";
import { toast as queue } from "@ui-sdk/core/toast";
import type { Toaster } from "@ui-sdk/core/toast";

// From ui-sdk's core, the same queue `@ui-sdk/react/toast` uses: it holds toasts until a Toaster
// (idle-toaster.tsx) draws them, without bringing the stack's code into the entry chunk.
// SAFETY: `@ui-sdk/react/toast` exports this very object (`var toast = coreToast`), typed
// `Toaster<ReactNode>` because its Toaster renders any React content; core types it for strings.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- one object, two typings (above)
export const toast = queue as Toaster<ReactNode>;

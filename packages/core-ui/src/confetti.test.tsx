import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { Confetti } from "./confetti";

type FrameCallback = (now: number) => void;

const jsdomGetContext =
  Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext") ?? {};

let frames: Array<FrameCallback> = [];

// A 2D context that records what's drawn; jsdom has no canvas.
const ctx = {
  globalAlpha: 1,
  fillStyle: "",
  setTransform: vi.fn<() => void>(),
  clearRect: vi.fn<() => void>(),
  save: vi.fn<() => void>(),
  restore: vi.fn<() => void>(),
  translate: vi.fn<() => void>(),
  rotate: vi.fn<() => void>(),
  scale: vi.fn<() => void>(),
  fillRect: vi.fn<() => void>(),
};

const cancelAnimationFrame = vi.fn<(id: number) => void>();

function allowMotion() {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
}

// Runs the frame the component last asked for, at `now` ms.
function runFrame(now: number): boolean {
  const frame = frames.shift();

  frame?.(now);

  return frame !== undefined;
}

beforeEach(() => {
  frames = [];
  vi.spyOn(performance, "now").mockReturnValue(0);
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => ctx,
  });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", cancelAnimationFrame);
});

afterEach(() => {
  cleanup();
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", jsdomGetContext);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test("under reduced motion it draws nothing", () => {
  render(<Confetti />);

  expect(frames).toHaveLength(0);
  expect(ctx.fillRect).not.toHaveBeenCalled();
});

test("fires the left cannon at once and the right one a moment later", () => {
  allowMotion();
  render(<Confetti />);

  runFrame(16);

  expect(ctx.fillRect).toHaveBeenCalledTimes(60);

  ctx.fillRect.mockClear();
  runFrame(200);

  expect(ctx.fillRect).toHaveBeenCalledTimes(120);
});

test("stops asking for frames once every particle has faded", () => {
  allowMotion();
  render(<Confetti />);

  let now = 0;

  while (now < 10_000 && runFrame(now)) {
    now += 33;
  }

  expect(frames).toHaveLength(0);
  expect(now).toBeLessThan(10_000);
});

test("unmounting cancels the pending frame", () => {
  allowMotion();

  const { unmount } = render(<Confetti />);

  unmount();

  expect(cancelAnimationFrame).toHaveBeenCalled();
});

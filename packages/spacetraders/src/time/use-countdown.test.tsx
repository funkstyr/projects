import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCountdown } from "./use-countdown";

const START = Date.parse("2026-01-01T00:00:00Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useCountdown", () => {
  it("calls onEnd once when it reaches 0", () => {
    const onEnd = vi.fn<() => void>();
    const { result } = renderHook(() => useCountdown("2026-01-01T00:00:03Z", onEnd));
    expect(result.current.label).toBe("3s");
    expect(onEnd).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.done).toBe(true);
    expect(onEnd).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("already past on mount: onEnd once, no repeat on rerender", () => {
    const onEnd = vi.fn<() => void>();

    const { result, rerender } = renderHook(() =>
      useCountdown("2025-12-31T00:00:00Z", () => onEnd()),
    );

    expect(result.current).toEqual({ ms: 0, label: "0s", done: true });
    rerender();
    rerender();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("a new until re-arms onEnd", () => {
    const onEnd = vi.fn<() => void>();

    const { rerender } = renderHook(({ until }) => useCountdown(until, onEnd), {
      initialProps: { until: "2025-12-31T00:00:00Z" },
    });

    expect(onEnd).toHaveBeenCalledTimes(1);

    rerender({ until: "2026-01-01T00:00:02Z" });
    expect(onEnd).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it("a new until is measured from the current time, not the last tick", () => {
    const onEnd = vi.fn<() => void>();

    const { result, rerender } = renderHook(({ until }) => useCountdown(until, onEnd), {
      initialProps: { until: "2026-01-01T00:00:10Z" },
    });

    act(() => {
      vi.advanceTimersByTime(900);
    });

    rerender({ until: "2026-01-01T00:00:02.900Z" });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(result.current.label).toBe("2s");

    rerender({ until: "2026-01-01T00:00:00.500Z" });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(result.current.done).toBe(true);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("idle when until is undefined", () => {
    const onEnd = vi.fn<() => void>();
    const { result } = renderHook(() => useCountdown(undefined, onEnd));
    expect(result.current).toEqual({ ms: 0, label: "0s", done: true });
    expect(onEnd).not.toHaveBeenCalled();
  });
});

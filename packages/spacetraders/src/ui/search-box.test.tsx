import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { SearchBox } from "./search-box";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function box(): HTMLInputElement {
  const input = screen.getByRole("searchbox", { name: "Search ships" });

  if (!(input instanceof HTMLInputElement)) {
    throw new Error("The search box is not an input");
  }

  return input;
}

function type(text: string): void {
  fireEvent.change(box(), { target: { value: text } });
}

function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

test("typing commits once, a moment after it stops", () => {
  const onCommit = vi.fn<(query: string) => void>();

  render(<SearchBox name="ships" value="" onCommit={onCommit} />);

  type("h");
  wait(100);
  type("ha");
  wait(199);

  expect(onCommit).not.toHaveBeenCalled();

  wait(1);

  expect(onCommit).toHaveBeenCalledExactlyOnceWith("ha");
});

test("a key typed while the committed query is on its way is kept and committed", () => {
  const onCommit = vi.fn<(query: string) => void>();

  const { rerender } = render(<SearchBox name="ships" value="" onCommit={onCommit} />);

  type("ha");
  wait(200);

  expect(onCommit).toHaveBeenLastCalledWith("ha");

  // The router hasn't answered yet: the box still shows the draft, and the user types on.
  type("hau");

  rerender(<SearchBox name="ships" value="ha" onCommit={onCommit} />);

  expect(box().value).toBe("hau");

  wait(200);

  expect(onCommit).toHaveBeenLastCalledWith("hau");

  rerender(<SearchBox name="ships" value="hau" onCommit={onCommit} />);

  expect(box().value).toBe("hau");
});

test("a query changed elsewhere (Back, Clear all) replaces the box text", () => {
  const onCommit = vi.fn<(query: string) => void>();

  const { rerender } = render(<SearchBox name="ships" value="" onCommit={onCommit} />);

  type("hau");
  wait(200);
  rerender(<SearchBox name="ships" value="hau" onCommit={onCommit} />);
  rerender(<SearchBox name="ships" value="ha" onCommit={onCommit} />);

  expect(box().value).toBe("ha");

  rerender(<SearchBox name="ships" value="" onCommit={onCommit} />);

  expect(box().value).toBe("");
  expect(onCommit).toHaveBeenCalledOnce();
});

test("Clear search commits an empty query at once", () => {
  const onCommit = vi.fn<(query: string) => void>();

  render(<SearchBox name="ships" value="hauler" onCommit={onCommit} />);

  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

  expect(onCommit).toHaveBeenCalledExactlyOnceWith("");
});

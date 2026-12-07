import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card";

afterEach(cleanup);

test("a card's title is plain text unless it's given a heading level", () => {
  render(
    <Card>
      <CardHeader>
        <CardTitle>Private API</CardTitle>

        <CardDescription>This is private</CardDescription>
      </CardHeader>

      <CardContent>Body</CardContent>
    </Card>,
  );

  expect(screen.getByText("Private API").tagName).toBe("DIV");
  expect(screen.queryByRole("heading")).toBeNull();
  expect(screen.getByText("Body")).toBeTruthy();
});

test("a title with a level is a heading at that level, for a page made of cards", () => {
  render(
    <Card>
      <CardHeader>
        <CardTitle level={2}>Sessions</CardTitle>
      </CardHeader>
    </Card>,
  );

  expect(screen.getByRole("heading", { level: 2, name: "Sessions" })).toBeTruthy();
});

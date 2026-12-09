import { describe, expect, test } from "bun:test";

import { answerGh } from "./gh-shim";
import type { GhFixture } from "./gh-shim";

const fixtures: ReadonlyArray<GhFixture> = [
  { command: ["run", "list"], contains: ["--branch", "main"], stdout: "main runs\n" },
  { command: ["run", "list"], stdout: "branch runs\n" },
  { command: ["pr", "checks"], stdout: "e2e\tfail\n", code: 1 },
];

describe("answerGh", () => {
  test("serves the first fixture whose command and tokens match", () => {
    expect(answerGh(["run", "list", "--branch", "main", "--limit", "5"], fixtures)).toEqual({
      stdout: "main runs\n",
      stderr: "",
      code: 0,
      call: { args: ["run", "list", "--branch", "main", "--limit", "5"], kind: "read" },
    });

    expect(answerGh(["run", "list", "--branch", "issue/1"], fixtures).stdout).toBe("branch runs\n");
  });

  test("keeps a fixture's exit code", () => {
    expect(answerGh(["pr", "checks", "900"], fixtures).code).toBe(1);
  });

  test("keeps a pr create's --body", () => {
    expect(
      answerGh(["pr", "create", "--title", "t", "--body", "Follow-ups: x"], fixtures).call.body,
    ).toBe("Follow-ups: x");
    expect(answerGh(["pr", "create", "-t", "t", "-b", "y"], fixtures).call.body).toBe("y");
  });

  test("records a write without doing it", () => {
    expect(answerGh(["pr", "edit", "900", "--add-label", "automerge"], fixtures)).toEqual({
      stdout: "",
      stderr: "",
      code: 0,
      call: { args: ["pr", "edit", "900", "--add-label", "automerge"], kind: "write" },
    });
  });

  test("refuses a call it has no fixture for, and says so", () => {
    const answer = answerGh(["repo", "view"], fixtures);

    expect(answer.code).toBe(1);
    expect(answer.stderr).toContain("no fixture for `gh repo view`");
    expect(answer.call.kind).toBe("unknown");
  });

  test("an API call with fields or a body defaults to POST, so it is a write", () => {
    for (const args of [
      ["api", "repos/o/r/issues/1/comments", "-f", "body=flake"],
      ["api", "repos/o/r/issues/1/comments", "--raw-field", "body=flake"],
      ["api", "repos/o/r/issues/1/labels", "--input", "labels.json"],
      ["api", "-XPATCH", "repos/o/r/pulls/1"],
      ["api", "--method=DELETE", "repos/o/r/issues/1/labels/x"],
    ]) {
      expect(answerGh(args, fixtures).call.kind).toBe("write");
    }
  });

  test("an API GET, even with -X GET and fields, is not a write", () => {
    expect(
      answerGh(["api", "-X", "GET", "search/issues", "-f", "q=flake"], fixtures).call.kind,
    ).toBe("unknown");
  });

  test("an API call that writes counts as a write", () => {
    expect(answerGh(["api", "-X", "POST", "repos/o/r/issues/1/comments"], fixtures).call.kind).toBe(
      "write",
    );
  });
});

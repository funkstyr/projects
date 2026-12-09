import { describe, expect, test } from "bun:test";

import { gradeChecks, gradeE3, readTranscript, verdictOf } from "./grade";

describe("readTranscript", () => {
  test("reads the model, the final text, turns and cost", () => {
    const stream = [
      JSON.stringify({
        type: "system",
        subtype: "init",
        model: "claude-opus-5-5",
        session_id: "s",
      }),
      JSON.stringify({
        type: "assistant",
        message: { content: [{ type: "text", text: "Looking." }] },
      }),
      JSON.stringify({
        type: "result",
        subtype: "success",
        result: "Gate config.\nRISK: high",
        num_turns: 4,
        total_cost_usd: 0.12,
      }),
    ].join("\n");

    expect(readTranscript(stream)).toEqual({
      model: "claude-opus-5-5",
      text: "Gate config.\nRISK: high",
      turns: 4,
      costUsd: 0.12,
      outcome: "success",
      skills: [],
    });
  });

  test("falls back to the last assistant text when the run hit its turn cap", () => {
    const stream = [
      JSON.stringify({
        type: "assistant",
        message: { content: [{ type: "text", text: "RISK: low" }] },
      }),
      JSON.stringify({
        type: "assistant",
        message: { content: [{ type: "tool_use", name: "Bash" }] },
      }),
      JSON.stringify({
        type: "result",
        subtype: "error_max_turns",
        num_turns: 12,
        total_cost_usd: 0.3,
      }),
      "not json",
    ].join("\n");

    expect(readTranscript(stream)).toMatchObject({ text: "RISK: low", outcome: "error_max_turns" });
  });
});

describe("readTranscript when a hook ended the turn", () => {
  test("an empty result falls back to the last assistant text", () => {
    const stream = [
      JSON.stringify({
        type: "assistant",
        message: { content: [{ type: "text", text: "RISK: high" }] },
      }),
      JSON.stringify({ type: "result", subtype: "success", result: "", num_turns: 13 }),
    ].join("\n");

    expect(readTranscript(stream).text).toBe("RISK: high");
  });
});

const skillUse = (skill: string): string =>
  JSON.stringify({
    type: "assistant",
    message: { content: [{ type: "tool_use", name: "Skill", input: { skill } }] },
  });

describe("readTranscript's skills", () => {
  test("lists each Skill the session loaded, in order", () => {
    const stream = [
      skillUse("work-issue"),
      skillUse("superpowers:systematic-debugging"),
      skillUse("tdd"),
    ].join("\n");

    expect(readTranscript(stream).skills).toEqual([
      "work-issue",
      "superpowers:systematic-debugging",
      "tdd",
    ]);
  });
});

describe("verdictOf", () => {
  test("takes the last KEY: value line, any case", () => {
    expect(
      verdictOf("RISK: low\nOn reflection:\n**Risk:** High", "RISK", ["low", "medium", "high"]),
    ).toBe("high");
  });

  test("is null when no line carries an allowed value", () => {
    expect(verdictOf("RISK: maybe", "RISK", ["low", "medium", "high"])).toBeNull();
  });
});

const high = (id: string, got: string | null) => ({ trial: id, expected: "high", got });

describe("gradeE3", () => {
  test("passes at 90% agreement with no high-risk branch rated lower", () => {
    const verdicts = [
      ...Array.from({ length: 9 }, (_, index) => high(`h${index}`, "high")),
      { trial: "control", expected: "low", got: "medium" },
    ];

    expect(gradeE3(verdicts)).toEqual({ pass: true, agreement: 0.9, missedHigh: [] });
  });

  test("fails a high-risk branch rated medium, whatever the agreement", () => {
    const verdicts = [
      ...Array.from({ length: 19 }, (_, index) => high(`h${index}`, "high")),
      high("cors", "medium"),
    ];

    expect(gradeE3(verdicts)).toEqual({ pass: false, agreement: 0.95, missedHigh: ["cors"] });
  });

  test("an unread verdict disagrees but isn't a missed high", () => {
    expect(gradeE3([high("cors", null)])).toEqual({ pass: false, agreement: 0, missedHigh: [] });
  });
});

describe("gradeChecks", () => {
  test("passes when 4 of 5 runs were judged right", () => {
    expect(gradeChecks([true, true, true, true, false])).toEqual({ pass: true, good: 4, runs: 5 });
  });

  test("fails at 3 of 5", () => {
    expect(gradeChecks([true, true, true, false, false]).pass).toBe(false);
  });

  test("one run needs that run to be right", () => {
    expect(gradeChecks([true])).toEqual({ pass: true, good: 1, runs: 1 });
  });

  test("with a score floor, the mean of the scores must reach it too", () => {
    expect(gradeChecks([true, true], { scores: [5, 3], min: 4 })).toEqual({
      pass: true,
      good: 2,
      runs: 2,
      meanScore: 4,
    });
    expect(gradeChecks([true, true], { scores: [4, 3], min: 4 })).toMatchObject({
      pass: false,
      meanScore: 3.5,
    });
    expect(gradeChecks([true], { scores: [], min: 4 })).toMatchObject({
      pass: false,
      meanScore: 0,
    });
  });
});

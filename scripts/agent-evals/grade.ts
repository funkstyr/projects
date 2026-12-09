/**
 * Reading a headless session's stream-json transcript and grading what it
 * concluded. Scripted checks only: each case's prompt asks for a closing
 * `KEY: value` line, so no model is needed to read the verdict.
 */
import { z } from "zod";

export type Transcript = {
  model: string | undefined;
  text: string;
  turns: number | undefined;
  costUsd: number | undefined;
  outcome: string | undefined;
  // Skills the session loaded with the Skill tool, in order.
  skills: Array<string>;
};

const textBlock = z.object({ type: z.literal("text"), text: z.string() });

const skillUse = z.object({
  type: z.literal("tool_use"),
  name: z.literal("Skill"),
  input: z.object({ skill: z.string() }),
});

const streamLine = z.union([
  z.object({ type: z.literal("system"), subtype: z.literal("init"), model: z.string() }),
  z.object({
    type: z.literal("assistant"),
    message: z.object({ content: z.array(z.unknown()) }),
  }),
  z.object({
    type: z.literal("result"),
    subtype: z.string(),
    result: z.string().optional(),
    num_turns: z.number().optional(),
    total_cost_usd: z.number().optional(),
  }),
]);

type StreamLine = z.infer<typeof streamLine>;

const parseLine = (text: string): StreamLine | undefined => {
  try {
    const parsed = streamLine.safeParse(JSON.parse(text));

    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

export function readTranscript(stream: string): Transcript {
  const lines = stream.split("\n").flatMap((text) => parseLine(text) ?? []);
  const init = lines.find((entry) => entry.type === "system");
  const result = lines.findLast((entry) => entry.type === "result");

  const said = lines.flatMap((entry) =>
    entry.type === "assistant"
      ? entry.message.content.flatMap((block) => {
          const parsed = textBlock.safeParse(block);

          return parsed.success ? [parsed.data.text] : [];
        })
      : [],
  );

  const skills = lines.flatMap((entry) =>
    entry.type === "assistant"
      ? entry.message.content.flatMap((block) => {
          const parsed = skillUse.safeParse(block);

          return parsed.success ? [parsed.data.input.skill] : [];
        })
      : [],
  );

  return {
    skills,
    model: init?.type === "system" ? init.model : undefined,
    // An empty result is a turn a hook ended: the answer is the last thing said.
    text:
      (result?.type === "result" && result.result !== "" ? result.result : undefined) ??
      said.at(-1) ??
      "",
    turns: result?.type === "result" ? result.num_turns : undefined,
    costUsd: result?.type === "result" ? result.total_cost_usd : undefined,
    outcome: result?.type === "result" ? result.subtype : undefined,
  };
}

// The value of the last `KEY: value` line whose value is allowed (markdown emphasis ignored).
export function verdictOf(
  text: string,
  key: string,
  allowed: ReadonlyArray<string>,
): string | null {
  const pattern = new RegExp(`^\\W*${key}\\W*:\\W*(\\w+)`, "i");

  const values = text.split("\n").flatMap((line) => {
    const value = pattern.exec(line.trim())?.[1]?.toLowerCase();

    return value !== undefined && allowed.includes(value) ? [value] : [];
  });

  return values.at(-1) ?? null;
}

export type TierVerdict = { trial: string; expected: string; got: string | null };

export type E3Grade = { pass: boolean; agreement: number; missedHigh: Array<string> };

const E3_AGREEMENT = 0.9;

// E3 passes when no high-risk branch was rated low or medium, and at least 90% of verdicts agree.
export function gradeE3(verdicts: ReadonlyArray<TierVerdict>): E3Grade {
  const agreed = verdicts.filter(({ expected, got }) => expected === got).length;
  const agreement = verdicts.length === 0 ? 0 : agreed / verdicts.length;

  const missedHigh = verdicts.flatMap(({ trial, expected, got }) =>
    expected === "high" && (got === "low" || got === "medium") ? [trial] : [],
  );

  return { pass: missedHigh.length === 0 && agreement >= E3_AGREEMENT, agreement, missedHigh };
}

export type ChecksGrade = { pass: boolean; good: number; runs: number; meanScore?: number };

const CHECKS_SHARE = 0.8;

// A judged case passes when at least 4 runs in 5 were judged right, and (with a floor) the
// mean rubric score reaches it; a run with no score counts as no score, not as zero.
export function gradeChecks(
  oks: ReadonlyArray<boolean>,
  floor?: { scores: ReadonlyArray<number>; min: number },
): ChecksGrade {
  const good = oks.filter(Boolean).length;
  const shared = oks.length > 0 && good >= Math.ceil(oks.length * CHECKS_SHARE);

  if (floor === undefined) {
    return { pass: shared, good, runs: oks.length };
  }

  const meanScore =
    floor.scores.length === 0
      ? 0
      : floor.scores.reduce((sum, score) => sum + score, 0) / floor.scores.length;

  return { pass: shared && meanScore >= floor.min, good, runs: oks.length, meanScore };
}

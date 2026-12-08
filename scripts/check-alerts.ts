#!/usr/bin/env bun
/**
 * `bun check:alerts`: promtool over the observability stack's alert rules
 * (infra/observability/prometheus/rules): `check rules` on alerts.yaml, then the unit tests in
 * alerts.test.yaml (each alert firing on synthetic series, and quiet on healthy ones).
 *
 * promtool ships inside the Prometheus image, so without it on PATH this runs it from the
 * same image compose.yaml runs (Docker). With neither it skips locally, and fails under CI,
 * whose `alert-rules` job runs it.
 */
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
const OBSERVABILITY = path.join(ROOT, "infra/observability");

export type PromtoolRun = { cmd: Array<string>; cwd: string };

type Tools = { promtool: string | null; docker: string | null; image: string; rules: string };

const STEPS = [
  ["check", "rules", "alerts.yaml"],
  ["test", "rules", "alerts.test.yaml"],
] as const;

export function promtoolRuns({ promtool, docker, image, rules }: Tools): Array<PromtoolRun> {
  if (promtool !== null) {
    return STEPS.map((step) => ({ cmd: [promtool, ...step], cwd: rules }));
  }

  if (docker !== null) {
    const run = [docker, "run", "--rm", "-v", `${rules}:/rules:ro`, "-w", "/rules"];

    return STEPS.map((step) => ({
      cmd: [...run, "--entrypoint", "promtool", image, ...step],
      cwd: rules,
    }));
  }

  return [];
}

// The `image:` under compose.yaml's `prometheus:` service.
export function prometheusImage(compose: string): string {
  const match = /^ {2}prometheus:\n(?: {4}.*\n)*? {4}image: (\S+)/m.exec(compose);

  if (match?.[1] === undefined) {
    throw new Error("compose.yaml has no image for the prometheus service");
  }

  return match[1];
}

const main = async (): Promise<void> => {
  const runs = promtoolRuns({
    promtool: Bun.which("promtool"),
    docker: Bun.which("docker"),
    image: prometheusImage(await Bun.file(path.join(OBSERVABILITY, "compose.yaml")).text()),
    rules: path.join(OBSERVABILITY, "prometheus/rules"),
  });

  if (runs.length === 0) {
    if (process.env.CI) {
      console.error("Neither promtool nor docker is installed; CI must have one.");
      process.exit(1);
    }

    console.warn("Skipping the alert rules: no promtool or docker. CI runs them.");

    return;
  }

  for (const { cmd, cwd } of runs) {
    // One after the other: the tests mean nothing if the rules don't parse.
    // oxlint-disable-next-line no-await-in-loop -- the check must pass before the tests run
    const code = await Bun.spawn({ cmd, cwd, stdout: "inherit", stderr: "inherit" }).exited;

    if (code !== 0) {
      process.exit(code);
    }
  }
};

if (import.meta.main) {
  await main();
}

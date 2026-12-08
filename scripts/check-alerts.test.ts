import { describe, expect, test } from "bun:test";

import { prometheusImage, promtoolRuns } from "./check-alerts";

const RULES = "/repo/infra/observability/prometheus/rules";

describe("promtoolRuns", () => {
  test("checks then tests the rules with promtool from PATH, in the rules folder", () => {
    expect(
      promtoolRuns({ promtool: "/usr/bin/promtool", docker: null, image: "x", rules: RULES }),
    ).toEqual([
      { cmd: ["/usr/bin/promtool", "check", "rules", "alerts.yaml"], cwd: RULES },
      { cmd: ["/usr/bin/promtool", "test", "rules", "alerts.test.yaml"], cwd: RULES },
    ]);
  });

  test("without promtool, runs it from the Prometheus image the stack uses", () => {
    const image = "prom/prometheus:v3.16.0";
    const docker = ["/usr/bin/docker", "run", "--rm", "-v", `${RULES}:/rules:ro`, "-w", "/rules"];

    expect(
      promtoolRuns({ promtool: null, docker: "/usr/bin/docker", image, rules: RULES }),
    ).toEqual([
      {
        cmd: [...docker, "--entrypoint", "promtool", image, "check", "rules", "alerts.yaml"],
        cwd: RULES,
      },
      {
        cmd: [...docker, "--entrypoint", "promtool", image, "test", "rules", "alerts.test.yaml"],
        cwd: RULES,
      },
    ]);
  });

  test("with neither, has nothing to run", () => {
    expect(promtoolRuns({ promtool: null, docker: null, image: "x", rules: RULES })).toEqual([]);
  });
});

describe("prometheusImage", () => {
  test("is the image compose.yaml runs Prometheus from", () => {
    expect(
      prometheusImage(
        "services:\n  otel:\n    image: otel/x:1\n  prometheus:\n    image: prom/prometheus:v3.16.0\n",
      ),
    ).toBe("prom/prometheus:v3.16.0");
  });
});

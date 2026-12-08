#!/usr/bin/env bun
/**
 * PreToolUse hook (through `.claude/hooks/guard-protected-files.sh`): refuse a tool call that
 * would change a protected file (`protected-paths.ts`). An Edit / Write / MultiEdit / NotebookEdit
 * by its path; a Bash command by the files it writes (`shell-writes.ts`). Exit 2 blocks the
 * call and shows stderr to Claude.
 */
import { z } from "zod";

import { protectedReason } from "./protected-paths";
import { shellWrites } from "./shell-writes";

const inputSchema = z.object({
  tool_input: z
    .object({
      file_path: z.string().optional(),
      notebook_path: z.string().optional(),
      command: z.string().optional(),
    })
    .optional(),
});

function writtenPaths(input: z.infer<typeof inputSchema>): Array<string> {
  const toolInput = input.tool_input ?? {};
  const path = toolInput.file_path ?? toolInput.notebook_path;

  if (path !== undefined) {
    return [path];
  }

  return toolInput.command === undefined ? [] : shellWrites(toolInput.command);
}

const main = async () => {
  const parsed = inputSchema.safeParse(await Bun.stdin.json());

  if (!parsed.success) {
    return;
  }

  for (const path of writtenPaths(parsed.data)) {
    const reason = protectedReason(path);

    if (reason !== undefined) {
      console.error(`Blocked: ${path} is protected. ${reason}`);
      process.exit(2);
    }
  }
};

if (import.meta.main) {
  await main();
}

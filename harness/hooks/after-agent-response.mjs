#!/usr/bin/env node
/**
 * afterAgentResponse：缓存本轮助手最终回复，供 stop hook 写入 SESSION_LOG / HANDOFF.last_agent_turn
 * stdin: { text, workspace_roots?, cwd? }
 * stdout: 无必需字段；输出空对象即可
 */
import { readFileSync } from "node:fs";
import { resolveHarnessRepoRoot } from "../lib/workspace-root.mjs";
import { writeLastAgentResponseCache } from "../lib/session-end-core.mjs";

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function main() {
  let data = {};
  try {
    data = JSON.parse(readStdin() || "{}");
  } catch {
    /* ignore */
  }

  const text = typeof data.text === "string" ? data.text : "";
  const roots = Array.isArray(data.workspace_roots) ? data.workspace_roots : [];
  const root = resolveHarnessRepoRoot(roots, data.cwd || process.cwd());

  if (text) writeLastAgentResponseCache(root, text);

  console.log(JSON.stringify({}));
}

main();

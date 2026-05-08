#!/usr/bin/env node
/**
 * sessionStart: 新 Composer 会话开始时注入 HANDOFF.json，便于 Agent 接续上一段工作。
 * stdin: { session_id, is_background_agent, composer_mode, ... }
 * stdout: { "additional_context": "..." }（仅使用文档支持的字段）
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { pickWorkspaceRoot } from "../lib/workspace-root.mjs";

const MAX_CTX = 12_000;

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function repoRoot() {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: process.cwd(),
      encoding: "utf8",
    }).trim();
  } catch {
    return process.cwd();
  }
}

function main() {
  let input = {};
  try {
    input = JSON.parse(readStdin() || "{}");
  } catch {
    // ignore
  }

  const roots = Array.isArray(input.workspace_roots) ? input.workspace_roots : [];
  const root =
    roots.length > 0 ? pickWorkspaceRoot(roots, input.cwd || process.cwd()) : repoRoot();
  const handoffPath = join(root, "HANDOFF.json");

  const lines = [
    "### Agent harness（sessionStart 自动注入）",
    "",
    "请先阅读根目录 **`HANDOFF.json`**（结构化交接），再按需查看 **`AGENT_SESSION_LOG.md`** 最新一节（人类可读）。",
    "",
  ];

  if (existsSync(handoffPath)) {
    const raw = readFileSync(handoffPath, "utf8").trimEnd();
    lines.push("#### HANDOFF.json", "", "```json", raw, "```", "");
  } else {
    lines.push(
      "_尚无 `HANDOFF.json`：需在上一次会话中用收尾词触发 `harness/hooks/prompt-session-end.mjs` 后才会生成。_",
      "",
    );
  }

  lines.push(
    `_session: ${input.session_id ?? "(unknown)"} | composer: ${input.composer_mode ?? "?"} | background: ${String(input.is_background_agent ?? "?")}_`,
  );

  let ctx = lines.join("\n");
  if (ctx.length > MAX_CTX) {
    ctx = `${ctx.slice(0, MAX_CTX)}\n\n…(truncated, read HANDOFF.json from disk for full JSON)`;
  }

  console.log(JSON.stringify({ additional_context: ctx }));
}

main();

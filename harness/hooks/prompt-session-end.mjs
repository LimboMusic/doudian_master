#!/usr/bin/env node
/**
 * beforeSubmitPrompt：收尾用语时 git 提交、AGENT_*、HANDOFF 等
 * stdin: Cursor JSON（prompt、workspace_roots、conversation_id、generation_id、cwd 等）
 * stdout: { "continue": true }
 */
import { readFileSync } from "node:fs";
import { pickWorkspaceRoot } from "../lib/workspace-root.mjs";
import { runUserTriggeredSessionEnd } from "../lib/session-end-core.mjs";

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

  const prompt = typeof data.prompt === "string" ? data.prompt : "";
  const roots = Array.isArray(data.workspace_roots) ? data.workspace_roots : [];
  const root = pickWorkspaceRoot(roots, data.cwd || process.cwd());
  const conversationId = typeof data.conversation_id === "string" ? data.conversation_id : "";
  const generationId =
    typeof data.generation_id === "string"
      ? data.generation_id
      : typeof data.generationId === "string"
        ? data.generationId
        : "";

  runUserTriggeredSessionEnd({
    root,
    prompt,
    conversationId,
    generationId,
    source: "hook",
  });

  console.log(JSON.stringify({ continue: true }));
}

main();

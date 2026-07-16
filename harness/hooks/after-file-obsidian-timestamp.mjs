#!/usr/bin/env node
/**
 * afterFileEdit / PostToolUse：修改 obsidian-kb/*.md 后，自动写入 UTC+8、精确到分钟的 updated_at。
 * 支持 file_path，也支持从 apply_patch 文本中提取 Add/Update File 目标。
 * 禁用：HARNESS_SKIP_OBSIDIAN_TIMESTAMP=1
 */
import { resolve } from "node:path";
import { emitEmpty, readInput, runHook } from "../lib/io.mjs";
import { stampObsidianFile } from "../lib/obsidian-timestamps.mjs";

function collectPatchPaths(value, output) {
  if (typeof value === "string") {
    for (const match of value.matchAll(/^\*\*\* (?:Add|Update) File: (.+)$/gm)) {
      output.add(match[1].trim());
    }
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const nested of Object.values(value)) collectPatchPaths(nested, output);
}

function collectTargetPaths(data) {
  const output = new Set();
  if (typeof data.file_path === "string") output.add(data.file_path);
  const toolInput = data.tool_input || data.toolInput;
  if (typeof toolInput?.file_path === "string") output.add(toolInput.file_path);
  if (typeof toolInput?.path === "string") output.add(toolInput.path);
  collectPatchPaths(data, output);
  return [...output];
}

runHook(() => {
  if (process.env.HARNESS_SKIP_OBSIDIAN_TIMESTAMP === "1") {
    emitEmpty();
    return;
  }

  const { data, root } = readInput();
  const now = new Date();
  for (const target of collectTargetPaths(data)) {
    const filePath = resolve(root, target);
    stampObsidianFile(root, filePath, now);
  }
  emitEmpty();
}, {});

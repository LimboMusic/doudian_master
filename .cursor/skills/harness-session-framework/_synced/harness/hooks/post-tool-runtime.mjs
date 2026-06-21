#!/usr/bin/env node
/**
 * postToolUse：追加运行时轨迹（不外泄大块 tool_output）
 */
import { runHook, readInput, emitEmpty } from "../lib/io.mjs";
import { recordToolSuccess } from "../lib/runtime-state.mjs";

runHook(() => {
  const { data, root } = readInput();
  recordToolSuccess(root, {
    tool_name: data.tool_name,
    tool_input: data.tool_input,
    duration_ms: data.duration,
  });
  emitEmpty();
}, {});

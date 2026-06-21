#!/usr/bin/env node
/**
 * postToolUseFailure：累计失败与错误摘要
 */
import { runHook, readInput, emitEmpty } from "../lib/io.mjs";
import { recordToolFailure } from "../lib/runtime-state.mjs";

runHook(() => {
  const { data, root } = readInput();
  recordToolFailure(root, {
    tool_name: data.tool_name,
    failure_type: data.failure_type,
    error_message: data.error_message,
  });
  emitEmpty();
}, {});

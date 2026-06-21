#!/usr/bin/env node
/**
 * preToolUse：对 Shell 类工具做与 beforeShellExecution 一致的安全审计
 * stdin: { tool_name / toolName, tool_input / toolInput, ... }
 */
import { runHook, readInput, getToolName, emitPermission } from "../lib/io.mjs";
import { auditShellCommand } from "../lib/shell-safety.mjs";

const SHELL_TOOLS = new Set(["shell", "bash"]);

runHook(() => {
  const { data, host } = readInput();
  // readInput 已把 Claude 的 tool_input.command 归一化到 data.command
  const toolName = getToolName(data);
  const input = data.tool_input ?? data.toolInput ?? {};
  const command =
    typeof data.command === "string" && data.command
      ? data.command
      : typeof input.command === "string"
        ? input.command
        : "";

  if (!SHELL_TOOLS.has(toolName) || !command) {
    emitPermission(host, { permission: "allow" });
    return;
  }

  emitPermission(host, auditShellCommand(command));
}, { permission: "allow" });

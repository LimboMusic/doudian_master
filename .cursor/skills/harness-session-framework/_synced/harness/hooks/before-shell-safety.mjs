#!/usr/bin/env node
/**
 * beforeShellExecution：Shell 命令安全策略（allow / deny / ask）
 * stdin: { command, cwd?, ... }
 */
import { runHook, readInput, emitPermission } from "../lib/io.mjs";
import { auditShellCommand } from "../lib/shell-safety.mjs";

runHook(() => {
  const { data, host } = readInput();
  const command = typeof data.command === "string" ? data.command : "";
  emitPermission(host, auditShellCommand(command));
}, { permission: "allow" });

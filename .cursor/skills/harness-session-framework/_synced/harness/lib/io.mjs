/**
 * 双宿主 I/O 适配层（Cursor + Claude Code）。
 *
 * 两套 IDE 的 hook 协议不同，但 lib/hook 逻辑共用；本模块抹平差异：
 *   - 输入：readInput() 检测宿主、解析 root，并把 Claude Code 的 tool_input.* 归一化成
 *     Cursor 扁平字段（command / file_path / tool_name），让既有 hook 逻辑几乎不用改。
 *   - 输出：emit* 系列按宿主选择正确的 JSON 协议。
 *   - 健壮性：runHook() 包裹异常，任何错误都不阻断会话。
 *
 * 宿主判定：Claude Code 的 stdin 带 `hook_event_name`，Cursor 不带。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { resolveHarnessRepoRoot } from "./workspace-root.mjs";

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

/**
 * 读取 stdin、检测宿主、解析 harness 根目录。
 * Claude Code 下额外把 tool_input.* 归一化为 Cursor 扁平字段。
 * @returns {{ data: any, host: 'cursor'|'claude', root: string, raw: string }}
 */
export function readInput() {
  const raw = readStdin();
  let data = {};
  try {
    data = JSON.parse(raw || "{}");
  } catch {
    /* ignore malformed stdin */
  }

  const host = data && data.hook_event_name ? "claude" : "cursor";

  let root;
  if (host === "claude") {
    root = resolveHarnessRepoRoot([], data.cwd || process.cwd());
    // 归一化：把 Claude Code 的工具负载映射到既有 hook 期望的扁平字段
    const ti = data.tool_input || data.toolInput || {};
    if (data.tool_name === undefined && typeof data.toolName === "string") {
      data.tool_name = data.toolName;
    }
    if (data.command === undefined && typeof ti.command === "string") {
      data.command = ti.command;
    }
    if (data.file_path === undefined) {
      if (typeof ti.file_path === "string") data.file_path = ti.file_path;
      else if (typeof ti.path === "string") data.file_path = ti.path;
    }
    if (data.tool_input === undefined && ti && Object.keys(ti).length) {
      data.tool_input = ti;
    }
  } else {
    const roots = Array.isArray(data.workspace_roots) ? data.workspace_roots : [];
    root = resolveHarnessRepoRoot(roots, data.cwd || process.cwd());
  }

  return { data, host, root, raw };
}

export const getPrompt = (d) => (typeof d?.prompt === "string" ? d.prompt : "");
export const getResponseText = (d) => (typeof d?.text === "string" ? d.text : "");
export const getToolName = (d) =>
  String(d?.tool_name ?? d?.toolName ?? "").toLowerCase();

function out(obj) {
  console.log(JSON.stringify(obj));
}

/**
 * 错误隔离：任何异常都打到 stderr 并输出安全 fallback，绝不抛出阻断会话。
 */
export function runHook(fn, fallback = {}) {
  try {
    fn();
  } catch (e) {
    try {
      process.stderr.write(`[harness] hook error: ${e?.message || e}\n`);
    } catch {
      /* ignore */
    }
    try {
      out(fallback);
    } catch {
      /* ignore */
    }
  }
}

/** 注入上下文（SessionStart / UserPromptSubmit）。空文本输出空对象。 */
export function emitContext(host, eventName, text) {
  if (!text) return out({});
  if (host === "claude") {
    out({ hookSpecificOutput: { hookEventName: eventName, additionalContext: text } });
  } else {
    out({ additional_context: text });
  }
}

/** 放行（prompt 阶段）。Cursor 习惯 { continue: true }；Claude 空对象即放行。 */
export function emitContinue(host) {
  out(host === "claude" ? {} : { continue: true });
}

/** 空响应（stop / postTool / afterResponse 无动作）。两宿主皆为空对象。 */
export function emitEmpty() {
  out({});
}

/** stop 阶段追加 followup，强制 Agent 再续一轮。 */
export function emitFollowup(host, message) {
  if (host === "claude") {
    out({ decision: "block", reason: message });
  } else {
    out({ followup_message: message });
  }
}

/** 拦截（如收尾前缺验证证据）。 */
export function emitBlock(host, message) {
  if (host === "claude") {
    out({ decision: "block", reason: message });
  } else {
    out({ continue: false, user_message: message });
  }
}

/**
 * Shell 安全裁决。result: { permission: 'allow'|'deny'|'ask', user_message?, agent_message? }
 * Cursor 直接透传；Claude 映射到 PreToolUse permissionDecision。
 */
export function emitPermission(host, result) {
  const permission = result?.permission || "allow";
  if (host === "claude") {
    out({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: ["allow", "deny", "ask"].includes(permission)
          ? permission
          : "allow",
        permissionDecisionReason:
          result?.agent_message || result?.user_message || "",
      },
    });
  } else {
    out(result || { permission: "allow" });
  }
}

/**
 * 编辑后提醒（afterFileEdit / PostToolUse）。
 * Cursor 透传富对象（reminder + 字段）；Claude 转成 additionalContext 文本。
 */
export function emitReminder(host, eventName, reminder) {
  if (host === "claude") {
    const text =
      typeof reminder === "string" ? reminder : reminder?.reminder || "";
    if (!text) return out({});
    out({ hookSpecificOutput: { hookEventName: eventName, additionalContext: text } });
  } else {
    out(typeof reminder === "string" ? { reminder } : reminder || {});
  }
}

// ---- 回复缓存（Cursor 用 afterAgentResponse 写；Claude 在 Stop 读 transcript 补写）----

/** Claude Code：从 transcript JSONL 取最后一条 assistant 文本（按 type 字段）。 */
export function readLastAssistantText(transcriptPath) {
  try {
    if (!transcriptPath || !existsSync(transcriptPath)) return "";
    const lines = readFileSync(transcriptPath, "utf8").trim().split("\n");
    for (let i = lines.length - 1; i >= 0; i--) {
      let obj;
      try {
        obj = JSON.parse(lines[i]);
      } catch {
        continue;
      }
      if (obj.type !== "assistant") continue;
      const content = obj.message?.content;
      const text = Array.isArray(content)
        ? content
            .filter((p) => p.type === "text")
            .map((p) => p.text)
            .join("\n")
        : String(content || "");
      if (text.trim()) return text;
    }
  } catch {
    /* ignore */
  }
  return "";
}

/** 轻量回复缓存写入（与 session-end-core.writeLastAgentResponseCache 同目标，供 io 内部使用）。 */
export function cacheResponse(root, text) {
  try {
    mkdirSync(resolve(root, ".data"), { recursive: true });
    writeFileSync(
      resolve(root, ".data/harness-last-response.json"),
      JSON.stringify({ text: String(text).slice(0, 12000), saved_at: new Date().toISOString() }),
    );
  } catch {
    /* ignore */
  }
}

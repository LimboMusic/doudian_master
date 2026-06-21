#!/usr/bin/env node
/**
 * stop：Agent 一轮结束（用户未发收尾词）时追加轻量 SESSION_LOG + HANDOFF.last_agent_turn
 * stdin: { status, loop_count, workspace_roots?, cwd? }
 * stdout: {} 或 { followup_message }（认知层切换 / 可选代码评审，见 harness/README.md）
 */
import { runHook, readInput, emitEmpty, emitFollowup, readLastAssistantText } from "../lib/io.mjs";
import { shouldThrottleAgentStop, recordAgentStop } from "../lib/debounce.mjs";
import {
  getAgentStopFingerprint,
  runAgentStopHandoff,
  writeLastAgentResponseCache,
} from "../lib/session-end-core.mjs";
import { buildAutoModeSwitchFollowup } from "../lib/cognitive-modes.mjs";
import { buildCodeReviewFollowupMessage } from "../lib/stop-code-review-followup.mjs";
import { trace } from "../lib/trace.mjs";

runHook(() => {
  const { data, host, root } = readInput();
  // Cursor 提供 status；Claude Code 的 Stop 仅在一轮真正结束时触发，视为 terminal。
  const status = host === "claude" ? "completed" : (data.status ?? "unknown");
  const loopCount = data.loop_count;

  const terminal = new Set(["completed", "error", "aborted"]);
  if (!terminal.has(String(status))) {
    emitEmpty();
    return;
  }

  // Claude Code 无 afterAgentResponse：在此从 transcript 补写「上一轮回复」缓存，
  // 供 runAgentStopHandoff 写入 HANDOFF.last_agent_turn。
  if (host === "claude") {
    const lastTurn = readLastAssistantText(data.transcript_path);
    if (lastTurn) {
      try {
        writeLastAgentResponseCache(root, lastTurn);
      } catch {
        /* ignore */
      }
    }
  }

  // followup 循环保护：Cursor 靠 loop_count + loop_limit；Claude 靠 stop_hook_active。
  const inLoop = host === "claude" ? Boolean(data.stop_hook_active) : Number(loopCount ?? 0) > 0;

  // 认知层：用户长期纠结时，stop 可选择发 followup 触发“换推理框架”再跑一轮。
  // 触发 followup 时不写 stop handoff（避免提前收尾）；循环中则跳过。
  if (!inLoop) {
    const followup = buildAutoModeSwitchFollowup(root, { status, loopCount });
    if (followup) {
      trace(root, "stop", { host, followup: "mode-switch" });
      emitFollowup(host, followup);
      return;
    }
  }

  const fp = getAgentStopFingerprint(root, status, loopCount);
  if (shouldThrottleAgentStop(root, fp)) {
    emitEmpty();
    return;
  }

  runAgentStopHandoff(root, { status, loopCount });
  recordAgentStop(root, fp);

  if (!inLoop) {
    const reviewFollowup = buildCodeReviewFollowupMessage(root, { status });
    if (reviewFollowup) {
      trace(root, "stop", { host, followup: "code-review" });
      emitFollowup(host, reviewFollowup);
      return;
    }
  }

  trace(root, "stop", { host, followup: false });
  emitEmpty();
}, {});

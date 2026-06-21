#!/usr/bin/env node
/**
 * afterAgentResponse：缓存本轮助手回复；若文末含 <agent_protocol_intent> JSON 则刷新 AGENT_TASK_PROTOCOL.md 意图区
 * stdin: { text, workspace_roots?, cwd? }
 * stdout: 无必需字段；输出空对象即可
 */
import { runHook, readInput, getResponseText, emitEmpty } from "../lib/io.mjs";
import { writeLastAgentResponseCache } from "../lib/session-end-core.mjs";
import { tryApplyProtocolIntentFromAssistantText } from "../lib/protocol-intent-from-response.mjs";

runHook(() => {
  const { data, root } = readInput();
  const text = getResponseText(data);

  if (text) writeLastAgentResponseCache(root, text);

  try {
    tryApplyProtocolIntentFromAssistantText(root, text);
  } catch (e) {
    process.stderr.write(`afterAgentResponse: protocol intent sync: ${e.message || e}\n`);
  }

  emitEmpty();
}, {});

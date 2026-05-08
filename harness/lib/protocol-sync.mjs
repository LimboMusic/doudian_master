/**
 * 每次用户收尾（beforeSubmitPrompt / harness:end）把摘要写入 AGENT_TASK_PROTOCOL.yaml 尾部 harness:auto 块。
 * 上方字段由人/Agent 维护，不会被本脚本改写。
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PROTOCOL_FILE = "AGENT_TASK_PROTOCOL.yaml";
const MARKER = "# --- harness:auto";

const MAX_PROMPT = 600;
const MAX_NOTE = 1200;
const MAX_DIGEST = 4500;

export function isProtocolSyncDisabled() {
  return process.env.HARNESS_SKIP_PROTOCOL_SYNC === "1";
}

/** YAML 双引号标量（用 JSON 字符串保证转义安全） */
function yamlDoubleQuoted(s) {
  return JSON.stringify(String(s).replace(/\r\n/g, "\n").trimEnd());
}

function literalBlockBody(text, indentSpaces) {
  const pad = " ".repeat(indentSpaces);
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  if (lines.length === 1 && lines[0] === "") return `${pad}\n`;
  return lines.map((l) => `${pad}${l}`).join("\n");
}

/**
 * @param {object} p
 * @param {string} p.root
 * @param {string} p.timeStr
 * @param {string} p.prompt
 * @param {string} p.note
 * @param {string} p.headShort
 * @param {string} p.handoffTier
 * @param {string} [p.conversationId]
 * @param {string} [p.gitDigestMarkdown]
 */
export function syncTaskProtocolYaml(root, p) {
  if (isProtocolSyncDisabled() || !root) return;

  const path = join(root, PROTOCOL_FILE);
  let head = "";
  if (existsSync(path)) {
    head = readFileSync(path, "utf8");
    const i = head.indexOf(MARKER);
    if (i !== -1) head = head.slice(0, i);
    head = head.replace(/\s*$/, "");
  } else {
    head = [
      "# 任务协议（人类可读 · 热状态）",
      "# — 上方字段请手工或与 Agent 协作维护",
      "# — 切勿将此文件纳入语义/RAG 向量索引",
      "",
      'active_feature: ""',
      "completed_steps: []",
      "next_steps: []",
      'blocked_on: ""',
      'recent_notes: ""',
    ].join("\n");
  }

  const prompt = String(p.prompt || "").slice(0, MAX_PROMPT);
  const note = String(p.note || "").slice(0, MAX_NOTE);
  const digest = String(p.gitDigestMarkdown || "").slice(0, MAX_DIGEST);
  const conv = p.conversationId ? String(p.conversationId).slice(0, 128) : "";

  const tail = [
    "",
    MARKER,
    "# （以下由 harness 收尾覆盖；勿手工依赖此处长期决策）",
    "harness_last_handoff:",
    `  local_time: ${yamlDoubleQuoted(p.timeStr || "")}`,
    `  handoff_tier: ${yamlDoubleQuoted(p.handoffTier || "fast")}`,
    `  session_prompt: ${yamlDoubleQuoted(prompt)}`,
    `  hook_note: ${yamlDoubleQuoted(note)}`,
    `  head_short: ${yamlDoubleQuoted(p.headShort || "")}`,
    `  conversation_id: ${yamlDoubleQuoted(conv)}`,
    "  git_digest_excerpt: |-",
    literalBlockBody(digest || "(无)", 4),
    "",
  ].join("\n");

  writeFileSync(path, `${head}${tail}`, "utf8");
}

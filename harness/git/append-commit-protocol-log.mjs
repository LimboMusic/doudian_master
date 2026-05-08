/**
 * Git post-commit：把当前 HEAD 写入 AGENT_TASK_PROTOCOL.md 提交记录区。
 */
import { git } from "../lib/git-utils.mjs";
import { appendCommitLogLine, ensureProtocolFile } from "../lib/agent-protocol-md.mjs";

function escapeSubject(s) {
  return String(s || "")
    .replace(/`/g, "'")
    .replace(/\r?\n/g, " ")
    .trim()
    .slice(0, 240);
}

export function shouldSkipCommitProtocolLog(root) {
  if (process.env.SKIP_PROTOCOL_COMMIT_LOG === "1") return true;
  if (process.env.HARNESS_SKIP_COMMIT_PROTOCOL_LOG === "1") return true;
  const subj = git(root, ["log", "-1", "--format=%s"], true).trim();
  if (subj === "chore: sync handoff files") return true;
  return false;
}

/** 在协议文件中追加一行，对应「刚刚完成」的这次提交（HEAD）。 */
export function recordCurrentCommitInProtocol(root) {
  ensureProtocolFile(root);
  const iso = git(root, ["log", "-1", "--format=%cI"], true).trim();
  const short = git(root, ["log", "-1", "--format=%h"], true).trim();
  const subj = git(root, ["log", "-1", "--format=%s"], true).trim();
  if (!iso || !short) return;
  const line = `- **${iso}** · \`${short}\` · ${escapeSubject(subj)}`;
  appendCommitLogLine(root, line);
}

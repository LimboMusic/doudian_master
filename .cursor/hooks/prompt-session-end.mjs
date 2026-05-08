#!/usr/bin/env node
/**
 * beforeSubmitPrompt: 用户输入收尾用语时自动 git 提交并写入 UPDATE_LOG.md
 * stdin: Cursor 注入的 JSON（含 prompt、workspace_roots 等）
 * stdout: { "continue": true } 始终放行提交
 */
import { appendFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

/** 手动追加收尾用语：整句为这些词之一（后面可有逗号、句号、空格等）即触发 commit */
const SESSION_END_PHRASES = [
  "完成了",
  "结束",
  "结束了",
  "搞定",
  "搞定了",
  "收尾",
  "先这样",
  "先到这",
  "好了",
  "好的，结束",
  "好的，完成",
  "好的，搞定",
  "done",
  "finished",
  "ok",
  "commit",
];

/** 超过该长度一般不视为「收尾短句」，避免误触 */
const MAX_PROMPT_LEN = 48;
/** 很短时：只要包含上面列表中某词也触发（防止多打一个前缀字） */
const SHORT_PROMPT_MAX_LEN = 12;

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function shouldTriggerCommit(text) {
  const t = text.trim();
  if (!t || t.length > MAX_PROMPT_LEN) return false;

  for (const phrase of SESSION_END_PHRASES) {
    const re = new RegExp(`^${escapeRegExp(phrase)}[，,。.!！\\s…]*$`, "iu");
    if (re.test(t)) return true;
  }

  if (t.length <= SHORT_PROMPT_MAX_LEN) {
    const lower = t.toLowerCase();
    for (const phrase of SESSION_END_PHRASES) {
      if (lower.includes(phrase.toLowerCase())) return true;
    }
  }

  return false;
}

function git(cwd, args, allowFail = false) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch (e) {
    if (allowFail) return "";
    throw e;
  }
}

function isGitRepo(cwd) {
  try {
    git(cwd, ["rev-parse", "--git-dir"]);
    return true;
  } catch {
    return false;
  }
}

function hasChanges(cwd) {
  const p = git(cwd, ["status", "--porcelain"]);
  return p.length > 0;
}

function appendUpdateLog(root, { prompt, commitHash, commitMsg, note }) {
  const path = join(root, "UPDATE_LOG.md");
  const now = new Date();
  const iso = now.toISOString().replace("T", " ").slice(0, 19);
  const block = `
## ${iso}

- **触发**: 提示词收尾关键词自动归档
- **原话**: ${prompt.replace(/\r?\n/g, " ").slice(0, 200)}
- **提交**: \`${commitHash || "(无变更或提交失败)"}\`
- **说明**: ${note}

`;
  appendFileSync(path, block, "utf8");
}

function main() {
  const raw = readStdin();
  let data = {};
  try {
    data = JSON.parse(raw || "{}");
  } catch {
    // ignore
  }

  const prompt = typeof data.prompt === "string" ? data.prompt : "";
  const roots = Array.isArray(data.workspace_roots) ? data.workspace_roots : [];
  const root = roots[0] || process.cwd();

  const out = { continue: true };

  if (!shouldTriggerCommit(prompt)) {
    console.log(JSON.stringify(out));
    return;
  }

  let note = "已检测收尾关键词。";
  let hash = "";

  try {
    if (!isGitRepo(root)) {
      note = "当前目录不是 git 仓库，已跳过 commit。";
      appendUpdateLog(root, { prompt, commitHash: "", commitMsg: "", note });
      console.log(JSON.stringify(out));
      return;
    }

    if (!hasChanges(root)) {
      note = "工作区无变更，已跳过 commit。";
      appendUpdateLog(root, {
        prompt,
        commitHash: git(root, ["rev-parse", "--short", "HEAD"], true),
        commitMsg: "",
        note,
      });
      console.log(JSON.stringify(out));
      return;
    }

    git(root, ["add", "-A"]);
    const subject = `chore: 会话收尾 ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
    const body = prompt.slice(0, 500).replace(/\r?\n/g, " ");
    try {
      git(root, ["commit", "-m", subject, "-m", body || "（无附加说明）"]);
    } catch (commitErr) {
      note = `git commit 失败: ${commitErr.message || commitErr}`;
      appendUpdateLog(root, {
        prompt,
        commitHash: "",
        commitMsg: subject,
        note,
      });
      console.log(JSON.stringify(out));
      return;
    }

    hash = git(root, ["rev-parse", "--short", "HEAD"], true);
    note = "已执行 git add -A 并提交。";
    appendUpdateLog(root, {
      prompt,
      commitHash: hash,
      commitMsg: subject,
      note,
    });
  } catch (e) {
    note = `执行失败: ${e.message || e}`;
    try {
      appendUpdateLog(root, { prompt, commitHash: hash, commitMsg: "", note });
    } catch {
      // ignore
    }
  }

  console.log(JSON.stringify(out));
}

main();

#!/usr/bin/env node
/**
 * beforeSubmitPrompt: 收尾用语时 git 提交、AGENT_UPDATE_LOG / AGENT_SESSION_LOG、AGENT_TODOLIST、HANDOFF 等
 * 路径：harness/hooks/prompt-session-end.mjs（由 .cursor/hooks.json 调用）
 * stdin: Cursor 注入的 JSON（含 prompt、workspace_roots、conversation_id 等）
 * stdout: { "continue": true } 始终放行提交
 *
 * Windows / macOS：需本机 PATH 中可用 `git` 与 `node`（与 .githooks 一致）。
 */
import { appendFileSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

/** 手动追加收尾用语：整句为这些词之一（后面可有逗号、句号、空格等）即触发 commit */
const SESSION_END_PHRASES = [
  "完成",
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

/** 超过该长度一般不视为「收尾短句」，避免误触；若含 TODOLIST 序号 (如 1.1) 可放宽 */
const MAX_PROMPT_LEN = 48;
const MAX_PROMPT_LEN_WITH_TASK_ID = 120;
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

/** 与 AGENT_TODOLIST.md 表格中的序号一致，如 1.1、4.9（避免匹配版本号 1.0.0 取前两个数字） */
function extractTaskIds(text) {
  const re = /\b([1-9]\d*)\.(\d{1,2})\b/g;
  const seen = new Set();
  const ids = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    const major = Number(m[1], 10);
    const minor = Number(m[2], 10);
    if (major < 1 || major > 9 || minor < 1 || minor > 99) continue;
    const id = `${major}.${minor}`;
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

function formatLocalTime(d = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 将 AGENT_TODOLIST.md 中 | [ ] | X.Y ... | 匹配 id 的行改为 [x] 并写入完成时间
 * @returns {{ updated: string[], skipped: string[] }}
 */
function applyTodolistProgress(root, ids, timeStr) {
  const path = join(root, "AGENT_TODOLIST.md");
  const result = { updated: [], skipped: [] };
  if (!ids.length) return result;
  if (!existsSync(path)) {
    for (const id of ids) result.skipped.push(`${id}(无AGENT_TODOLIST.md)`);
    return result;
  }

  let content = readFileSync(path, "utf8");
  const lines = content.split(/\r?\n/);
  const idSet = new Set(ids);

  /** 任务列：序号 + 正文，与完成时间列以 ` | ` 分隔（正文不含 |） */
  const rowOpenRe = /^\| \[ \] \| (\d+)\.(\d+)\s(.+?) \| ([^|]*)\|\s*$/;

  const out = lines.map((line) => {
    const m = line.match(rowOpenRe);
    if (!m) return line;
    const id = `${m[1]}.${m[2]}`;
    if (!idSet.has(id)) return line;
    const taskBody = m[3];
    result.updated.push(id);
    return `| [x] | ${id} ${taskBody} | ${timeStr} |`;
  });

  const updatedSet = new Set(result.updated);
  for (const id of ids) {
    if (updatedSet.has(id)) continue;
    const hasOpen = lines.some((line) => {
      const mm = line.match(/^\| \[ \] \| (\d+)\.(\d+)\s/);
      return mm && `${mm[1]}.${mm[2]}` === id;
    });
    const hasDone = lines.some((line) => {
      const mm = line.match(/^\| \[x\] \| (\d+)\.(\d+)\s/);
      return mm && `${mm[1]}.${mm[2]}` === id;
    });
    if (hasDone) result.skipped.push(`${id}(已是[x])`);
    else if (!hasOpen) result.skipped.push(`${id}(无匹配行)`);
  }

  content = out.join("\n");
  const hookNote = result.updated.length
    ? `Hook 勾选 TODOLIST：${result.updated.join("、")}`
    : ids.length
      ? `Hook：未勾选（序号无匹配行或已为 [x]）：${ids.join("、")}`
      : "";
  if (hookNote) {
    content = content.replace(
      /\*最后整体更新：[^*]*\*/,
      `*最后整体更新：${timeStr}（${hookNote}）*`,
    );
    if (!content.includes("*最后整体更新：")) {
      content = content.trimEnd() + `\n\n*最后整体更新：${timeStr}（${hookNote}）*\n`;
    }
  }

  writeFileSync(path, content, "utf8");
  return result;
}

function shouldTriggerCommit(text) {
  const t = text.trim();
  if (!t) return false;
  const hasTaskId = extractTaskIds(t).length > 0;
  const maxLen = hasTaskId ? MAX_PROMPT_LEN_WITH_TASK_ID : MAX_PROMPT_LEN;
  if (t.length > maxLen) return false;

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

function appendUpdateLog(root, { prompt, commitHash, commitMsg, note, todolistLine }) {
  const path = join(root, "AGENT_UPDATE_LOG.md");
  const now = new Date();
  const iso = now.toISOString().replace("T", " ").slice(0, 19);
  const todoBlock = todolistLine ? `\n- **TODOLIST**: ${todolistLine}` : "";
  const block = `
## ${iso}

- **触发**: 提示词收尾关键词自动归档
- **原话**: ${prompt.replace(/\r?\n/g, " ").slice(0, 200)}
- **提交**: \`${commitHash || "(无变更或提交失败)"}\`
- **说明**: ${note}${todoBlock}

`;
  appendFileSync(path, block, "utf8");
}

function readSessionAnchor(root) {
  try {
    return readFileSync(join(root, ".data", "session-log-anchor"), "utf8").trim();
  } catch {
    return "";
  }
}

function writeSessionAnchor(root, fullHead) {
  if (!fullHead) return;
  mkdirSync(join(root, ".data"), { recursive: true });
  writeFileSync(join(root, ".data", "session-log-anchor"), `${fullHead}\n`, "utf8");
}

function buildGitSummaryMarkdown(root, anchorBefore) {
  const parts = [];
  const st = git(root, ["status", "-sb"], true);
  parts.push("#### `git status -sb`", "", "```text", st || "(空)", "```");

  const head = git(root, ["rev-parse", "HEAD"], true);
  if (!head) {
    parts.push("", "_无法解析 HEAD。_");
    return parts.join("\n");
  }

  if (anchorBefore && anchorBefore !== head) {
    const rlog = git(
      root,
      ["log", `${anchorBefore}..HEAD`, "--oneline", "--no-decorate", "-n", "100"],
      true,
    );
    parts.push(
      "",
      `#### 自上一 Session 起的新提交（\`${anchorBefore.slice(0, 7)}…→${head.slice(0, 7)}\`）`,
      "",
      "```text",
      rlog || "(无)",
      "```",
    );
    const stat = git(root, ["diff", `${anchorBefore}..HEAD`, "--stat"], true);
    if (stat) {
      parts.push("", "#### 上述提交的累计 `diff --stat`", "", "```text", stat, "```");
    }
  } else {
    const recent = git(root, ["log", "-15", "--oneline", "--no-decorate"], true);
    const hint = anchorBefore
      ? "*锚点与 HEAD 一致（自上次记录以来尚未产生新提交）*"
      : "*无本地锚点（首次在本机收尾，或已删除 .data/session-log-anchor）*";
    parts.push("", `${hint} **最近 15 条提交：**`, "", "```text", recent || "(空)", "```");
  }

  const unstaged = git(root, ["diff", "--stat"], true);
  if (unstaged) {
    parts.push("", "#### 收尾后仍有「未暂存」变更", "", "```text", unstaged, "```");
  }
  const staged = git(root, ["diff", "--cached", "--stat"], true);
  if (staged) {
    parts.push("", "#### 收尾后「暂存区」变更", "", "```text", staged, "```");
  }

  return parts.join("\n");
}

function appendSessionLogEntry(root, params) {
  const path = join(root, "AGENT_SESSION_LOG.md");
  const {
    timeStr,
    prompt,
    conversationId,
    todolistSummary,
    note,
    headShort,
    anchorBefore,
    summaryMd,
  } = params;

  const convLine = conversationId ? `\n- **conversation_id**: \`${conversationId}\`` : "";
  const todoLine = todolistSummary ? `\n- **TODOLIST**: ${todolistSummary}` : "";
  const anchorLine = anchorBefore
    ? `\n- **上一 Session 结束时的锚点 (HEAD)**: \`${anchorBefore.slice(0, 7)}\`（完整 hash 在本地 \`.data/session-log-anchor\`）`
    : "\n- **上一 Session 锚点**: _无（本机首次或尚无 .data/session-log-anchor）_";

  const block = `
## Session 结束 · ${timeStr}

### 给后续 Session / AI 的摘要
- **收尾提示**: ${String(prompt).replace(/\s+/g, " ").trim().slice(0, 800)}${convLine}${todoLine}
- **本段结束时的 HEAD**: \`${headShort || "(无)"}\`${anchorLine}
- **机读交接**: 根目录 \`HANDOFF.json\`（与本节同时写入）

### Hook / 流程说明
${String(note).replace(/\r?\n/g, " ").trim()}

### 仓库变更（git 摘要）
${summaryMd}

---

`;

  if (!existsSync(path)) {
    writeFileSync(
      path,
      `# Session 记录\n\n（首次由 hook 创建；说明见仓库内 AGENT_SESSION_LOG.md 文首。）\n\n---\n\n`,
      "utf8",
    );
  }
  appendFileSync(path, block, "utf8");
}

/** 自 anchor..HEAD 的提交涉及文件 + 当前工作区/暂存区变更路径（posix） */
function collectTouchedFiles(root, anchorBefore, headFull) {
  const files = new Set();
  if (!isGitRepo(root) || !headFull) return [];
  const addChunk = (chunk) => {
    for (const line of String(chunk).split("\n")) {
      const t = line.trim().replace(/\\/g, "/");
      if (t) files.add(t);
    }
  };
  if (anchorBefore && anchorBefore !== headFull) {
    addChunk(git(root, ["diff", "--name-only", `${anchorBefore}..HEAD`], true));
  }
  addChunk(git(root, ["diff", "--name-only"], true));
  addChunk(git(root, ["diff", "--cached", "--name-only"], true));
  return [...files].sort();
}

function writeHandoffJson(
  root,
  {
    timeStr,
    prompt,
    conversationId,
    note,
    headShort,
    headFull,
    anchorBefore,
    taskIds,
    todolistResult,
    filesTouched,
  },
) {
  const path = join(root, "HANDOFF.json");
  const iso = new Date().toISOString();
  const payload = {
    version: 1,
    schema: "doudian-master-handoff",
    updated_at: iso,
    updated_at_local: timeStr,
    session_end_prompt: String(prompt).replace(/\s+/g, " ").trim().slice(0, 2000),
    conversation_id: conversationId || null,
    hook_note: String(note).replace(/\s+/g, " ").trim().slice(0, 4000),
    git: {
      head: headFull || null,
      head_short: headShort || null,
      anchor_before: anchorBefore || null,
    },
    todolist: {
      task_ids_in_prompt: taskIds,
      updated: todolistResult.updated,
      skipped: todolistResult.skipped,
    },
    files_touched: filesTouched,
    next_suggested: [
      "Read HANDOFF.json (this file) for structured state.",
      "Read harness/README.md for the full agent-harness design.",
      "Skim AGENT_SESSION_LOG.md (latest \"Session 结束\" section) for human-readable context.",
      "Run npm run build (or project checks) if code changed.",
    ],
  };
  writeFileSync(path, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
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
  const conversationId = typeof data.conversation_id === "string" ? data.conversation_id : "";

  const out = { continue: true };

  if (!shouldTriggerCommit(prompt)) {
    console.log(JSON.stringify(out));
    return;
  }

  const anchorBefore = readSessionAnchor(root);
  const timeStr = formatLocalTime();
  const taskIds = extractTaskIds(prompt);
  let todolistResult = { updated: [], skipped: [] };
  let todolistSummary = "";
  if (taskIds.length) {
    todolistResult = applyTodolistProgress(root, taskIds, timeStr);
    if (todolistResult.updated.length) {
      todolistSummary = `已勾选 ${todolistResult.updated.join("、")}（${timeStr}）`;
    }
    if (todolistResult.skipped.length) {
      todolistSummary = [todolistSummary, `未改：${todolistResult.skipped.join("；")}`].filter(Boolean).join(" ");
    }
  }

  let note = todolistSummary ? `已检测收尾关键词。${todolistSummary}` : "已检测收尾关键词。";
  let hash = "";

  try {
    if (!isGitRepo(root)) {
      note = `${note} 当前目录不是 git 仓库，已跳过 commit。`;
      appendUpdateLog(root, {
        prompt,
        commitHash: "",
        commitMsg: "",
        note,
        todolistLine: todolistSummary || undefined,
      });
    } else if (!hasChanges(root)) {
      note = `${note} 工作区无变更，已跳过 commit。`;
      appendUpdateLog(root, {
        prompt,
        commitHash: git(root, ["rev-parse", "--short", "HEAD"], true),
        commitMsg: "",
        note,
        todolistLine: todolistSummary || undefined,
      });
    } else {
      git(root, ["add", "-A"]);
      const subject = `chore: 会话收尾 ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
      const body = prompt.slice(0, 500).replace(/\r?\n/g, " ");
      let committed = false;
      try {
        git(root, ["commit", "-m", subject, "-m", body || "（无附加说明）"]);
        committed = true;
      } catch (commitErr) {
        note = `${note} git commit 失败: ${commitErr.message || commitErr}`;
        appendUpdateLog(root, {
          prompt,
          commitHash: "",
          commitMsg: subject,
          note,
          todolistLine: todolistSummary || undefined,
        });
      }
      if (committed) {
        hash = git(root, ["rev-parse", "--short", "HEAD"], true);
        note = `${note} 已执行 git add -A 并提交（AGENT_UPDATE_LOG 由 git post-commit 写入）。`;
      }
    }
  } catch (e) {
    note = `${note} 执行失败: ${e.message || e}`;
    try {
      appendUpdateLog(root, {
        prompt,
        commitHash: hash,
        commitMsg: "",
        note,
        todolistLine: todolistSummary || undefined,
      });
    } catch {
      // ignore
    }
  }

  const gitOk = isGitRepo(root);
  const headShort = gitOk ? git(root, ["rev-parse", "--short", "HEAD"], true) : "";
  const headFull = gitOk ? git(root, ["rev-parse", "HEAD"], true) : "";
  const summaryMd = gitOk ? buildGitSummaryMarkdown(root, anchorBefore) : "_当前目录不是 git 仓库。_";
  const filesFromGit = collectTouchedFiles(root, anchorBefore, headFull);
  const filesTouched = [...new Set([...filesFromGit, "HANDOFF.json", "AGENT_SESSION_LOG.md"])].sort();

  writeHandoffJson(root, {
    timeStr,
    prompt,
    conversationId,
    note,
    headShort,
    headFull,
    anchorBefore,
    taskIds,
    todolistResult,
    filesTouched,
  });

  appendSessionLogEntry(root, {
    timeStr,
    prompt,
    conversationId,
    todolistSummary,
    note,
    headShort,
    anchorBefore,
    summaryMd,
  });

  if (isGitRepo(root)) {
    try {
      const toAdd = [];
      for (const f of ["HANDOFF.json", "AGENT_SESSION_LOG.md"]) {
        const p = join(root, f);
        if (!existsSync(p)) continue;
        if (git(root, ["status", "--porcelain", "--", f], true).trim()) toAdd.push(f);
      }
      if (toAdd.length) {
        git(root, ["add", ...toAdd]);
        git(root, ["commit", "-m", "chore: handoff & session log (cursor hook)"]);
      }
    } catch {
      // 无变更或提交失败时忽略
    }
    const finalHead = git(root, ["rev-parse", "HEAD"], true);
    if (finalHead) writeSessionAnchor(root, finalHead);
  }

  console.log(JSON.stringify(out));
}

main();

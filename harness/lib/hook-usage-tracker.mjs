/**
 * 记录 Cursor command hooks 调用次数与耗时，可选生成 Markdown 报告。
 * 数据：.data/hook-usage.json（gitignore）
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";

const DATA_FILE = "hook-usage.json";
const MAX_RUNS = 300;

function envOn(key, defaultTrue) {
  const v = process.env[key];
  if (v === undefined || v === null || v === "") return defaultTrue;
  const s = String(v).trim().toLowerCase();
  if (["0", "false", "no", "off"].includes(s)) return false;
  if (["1", "true", "yes", "on"].includes(s)) return true;
  return defaultTrue;
}

function mdPath(root) {
  const p = process.env.HARNESS_HOOK_USAGE_MD_PATH ?? "docs/hook-usage-report.md";
  if (isAbsolute(p)) return p;
  return join(root, p.replace(/^\//, ""));
}

export function shouldTrackHookUsage() {
  return envOn("HARNESS_HOOK_USAGE_TRACK", true);
}

function shouldWriteMarkdown() {
  return envOn("HARNESS_HOOK_USAGE_MD", true);
}

function loadState(root) {
  const p = join(root, ".data", DATA_FILE);
  if (!existsSync(p)) {
    return { version: 1, runs: [], aggregates: {} };
  }
  try {
    const j = JSON.parse(readFileSync(p, "utf8"));
    if (!j || typeof j !== "object") return { version: 1, runs: [], aggregates: {} };
    return {
      version: 1,
      runs: Array.isArray(j.runs) ? j.runs : [],
      aggregates: j.aggregates && typeof j.aggregates === "object" ? j.aggregates : {},
    };
  } catch {
    return { version: 1, runs: [], aggregates: {} };
  }
}

function saveState(root, state) {
  const dir = join(root, ".data");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, DATA_FILE), JSON.stringify(state, null, 2), "utf8");
}

function aggKey(event, scriptBasename) {
  return `${event}::${scriptBasename}`;
}

/**
 * @param {string} root - 仓库根
 * @param {{ event: string, scriptRel: string, durationMs: number, exitCode: number, stderrTail?: string }} run
 */
export function recordHookRun(root, run) {
  if (!shouldTrackHookUsage()) return;

  const scriptBasename = run.scriptRel.replace(/^.*[/\\]/, "");
  const key = aggKey(run.event, scriptBasename);
  const state = loadState(root);

  const row = {
    at: new Date().toISOString(),
    event: run.event,
    script: scriptBasename,
    duration_ms: run.durationMs,
    exit_code: run.exitCode,
    ok: run.exitCode === 0,
  };
  if (run.stderrTail && run.exitCode !== 0) {
    row.stderr_tail = run.stderrTail.slice(0, 400);
  }

  state.runs.push(row);
  if (state.runs.length > MAX_RUNS) {
    state.runs = state.runs.slice(-MAX_RUNS);
  }

  const cur = state.aggregates[key] ?? {
    event: run.event,
    script: scriptBasename,
    invocations: 0,
    failures: 0,
    total_duration_ms: 0,
    last_at: null,
    last_exit_code: null,
  };
  cur.invocations += 1;
  cur.total_duration_ms += run.durationMs;
  if (run.exitCode !== 0) cur.failures += 1;
  cur.last_at = row.at;
  cur.last_exit_code = run.exitCode;
  state.aggregates[key] = cur;

  saveState(root, state);

  if (shouldWriteMarkdown()) {
    writeHookUsageMarkdown(root, state);
  }
}

function esc(s) {
  return String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

/**
 * @param {string} root
 * @param {ReturnType<typeof loadState>} state
 */
export function writeHookUsageMarkdown(root, state) {
  const outPath = mdPath(root);
  mkdirSync(dirname(outPath), { recursive: true });

  const keys = Object.keys(state.aggregates).sort((a, b) => {
    const ca = state.aggregates[a].invocations;
    const cb = state.aggregates[b].invocations;
    return cb - ca || a.localeCompare(b);
  });

  const summaryLines = [
    "| Cursor 事件 | Hook 脚本 | 调用次数 | 失败次数 | 平均耗时 (ms) | 最近退出码 | 最近调用 (UTC) |",
    "| --- | --- | ---: | ---: | ---: | ---: | --- |",
  ];

  for (const k of keys) {
    const a = state.aggregates[k];
    const avg = a.invocations ? Math.round(a.total_duration_ms / a.invocations) : 0;
    summaryLines.push(
      `| ${esc(a.event)} | \`${esc(a.script)}\` | ${a.invocations} | ${a.failures} | ${avg} | ${a.last_exit_code ?? ""} | ${esc(a.last_at ?? "")} |`,
    );
  }

  const recent = [...state.runs].reverse().slice(0, 40);
  const recentLines = [
    "",
    "## 最近调用（最多 40 条，新在上）",
    "",
    "| 时间 (UTC) | 事件 | 脚本 | 耗时 ms | 退出码 |",
    "| --- | --- | --- | ---: | ---: |",
  ];
  for (const r of recent) {
    recentLines.push(
      `| ${esc(r.at)} | ${esc(r.event)} | \`${esc(r.script)}\` | ${r.duration_ms} | ${r.exit_code} |`,
    );
  }

  const body = [
    "# Cursor Hooks 使用统计",
    "",
    "> **自动生成**：由 `harness/lib/run-hook.mjs` 包装各 hook 写入；关闭追踪：`HARNESS_HOOK_USAGE_TRACK=0`；仅 JSON 不写此文：`HARNESS_HOOK_USAGE_MD=0`。路径：`HARNESS_HOOK_USAGE_MD_PATH`。",
    "",
    `- **更新时间**：${new Date().toISOString()}`,
    `- **数据文件**：\`.data/hook-usage.json\`（不计入 git）`,
    "",
    "## 汇总（按调用次数降序）",
    "",
    ...summaryLines,
    ...recentLines,
    "",
  ].join("\n");

  writeFileSync(outPath, body, "utf8");
}

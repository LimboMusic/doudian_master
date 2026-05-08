#!/usr/bin/env node
/**
 * Git post-commit 入口（纯 Node，便于 Windows / macOS 行为一致）。
 * 依赖：本机已安装 Git、`git` 与 `node` 在 PATH 中（Cursor / 终端通常已满足）。
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

function repoRoot() {
  return execFileSync("git", ["rev-parse", "--show-toplevel"], {
    cwd: process.cwd(),
    encoding: "utf8",
  }).trim();
}

function isFileDirty(cwd, relPath) {
  if (!existsSync(join(cwd, relPath))) return false;
  try {
    const out = execFileSync("git", ["status", "--porcelain", "--", relPath], {
      cwd,
      encoding: "utf8",
    });
    return out.trim().length > 0;
  } catch {
    return false;
  }
}

function hasStagedChanges(cwd) {
  try {
    execFileSync("git", ["diff", "--cached", "--quiet"], { cwd, stdio: "ignore" });
    return false;
  } catch {
    return true;
  }
}

const root = repoRoot();
process.chdir(root);

const logScript = join(root, "harness", "git", "update-log-append-commit.mjs");
if (existsSync(logScript)) {
  spawnSync(process.execPath, [logScript], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
}

const watch = ["AGENT_UPDATE_LOG.md", "AGENT_SESSION_LOG.md", "HANDOFF.json"];
const dirty = watch.filter((f) => isFileDirty(root, f));
if (dirty.length === 0) process.exit(0);

execFileSync("git", ["add", ...dirty], { cwd: root, stdio: "inherit" });

if (!hasStagedChanges(root)) process.exit(0);

execFileSync("git", ["commit", "-m", "chore: sync log files"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, SKIP_UPDATE_LOG: "1" },
});

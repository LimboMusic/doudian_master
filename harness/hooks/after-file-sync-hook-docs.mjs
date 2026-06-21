#!/usr/bin/env node
/**
 * afterFileEdit：更新 harness hook 源码或注册表后，刷新 docs/harness/hooks/*.md
 * 禁用：HARNESS_SKIP_HOOK_DOC_SYNC=1
 * 文档双轨：人类读 docs/harness/human/；AI 写 hook 见 docs/harness/code/README.md
 *
 * stdin: { file_path, edits? }
 */
import { dirname, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { runHook, readInput, emitEmpty } from "../lib/io.mjs";
import { syncHookDocs } from "../lib/sync-hook-docs.mjs";

function gitRootFromFile(absolutePath) {
  const dir = dirname(resolve(absolutePath));
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return null;
  }
}

function normRel(root, absPath) {
  try {
    return relative(root, absPath).replace(/\\/g, "/");
  } catch {
    return "";
  }
}

/** @param {string} rel */
function shouldSync(rel) {
  if (!rel || rel.startsWith("..")) return false;
  if (/^harness\/hooks\/[^/]+\.mjs$/.test(rel)) return true;
  if (rel === "harness/lib/hook-script-descriptions.json") return true;
  if (rel === "harness/lib/sync-hook-docs.mjs") return true;
  if (rel === ".cursor/hooks.json") return true;
  return false;
}

runHook(() => {
  if (process.env.HARNESS_SKIP_HOOK_DOC_SYNC === "1") {
    emitEmpty();
    return;
  }

  const { data } = readInput();
  const filePath = typeof data.file_path === "string" ? data.file_path : "";
  if (!filePath) {
    emitEmpty();
    return;
  }

  const root = gitRootFromFile(filePath);
  if (!root) {
    emitEmpty();
    return;
  }

  const rel = normRel(root, filePath);
  if (!shouldSync(rel)) {
    emitEmpty();
    return;
  }

  try {
    syncHookDocs(root);
  } catch (e) {
    process.stderr.write(`[after-file-sync-hook-docs] ${e?.message || e}\n`);
    process.exitCode = 1;
  }

  emitEmpty();
}, {});

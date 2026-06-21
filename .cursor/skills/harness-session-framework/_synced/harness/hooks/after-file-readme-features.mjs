#!/usr/bin/env node
/**
 * afterFileEdit：保存 src/features 注册表或任一 feature 模块后，自动刷新 README.md 中的功能列表区块。
 * 禁用：HARNESS_SKIP_README_FEATURES_SYNC=1
 *
 * stdin: { file_path, edits? }
 */
import { dirname, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { runHook, readInput, emitEmpty } from "../lib/io.mjs";
import { syncReadmeFeatures } from "../lib/sync-readme-features.mjs";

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
function shouldSyncReadme(rel) {
  if (!rel || rel.startsWith("..")) return false;
  if (rel === "src/features/index.ts") return true;
  return /^src\/features\/[^/]+\/index\.ts$/.test(rel);
}

runHook(() => {
  if (process.env.HARNESS_SKIP_README_FEATURES_SYNC === "1") {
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
  if (!shouldSyncReadme(rel)) {
    emitEmpty();
    return;
  }

  try {
    syncReadmeFeatures(root);
  } catch (err) {
    process.stderr.write(`[readme-features-hook] ${err instanceof Error ? err.message : err}\n`);
  }

  emitEmpty();
}, {});

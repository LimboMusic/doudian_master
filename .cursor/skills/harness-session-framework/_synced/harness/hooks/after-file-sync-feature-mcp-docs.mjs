#!/usr/bin/env node
/**
 * afterFileEdit：保存 src/features 下源码或注册表后，刷新
 * - tests/mcp/features/<id>.md 的 AUTO 区块
 * - src/features/<dir>/README.md 的 AUTO 区块（用户向流程说明的索引区）
 * 禁用：HARNESS_SKIP_FEATURE_MCP_DOC_SYNC=1
 * 相关规范：docs/script/code/mcp-session-record.md；文档树：docs/README.md
 *
 * stdin: { file_path, edits? }
 */
import { dirname, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { runHook, readInput, emitEmpty } from "../lib/io.mjs";
import { syncAllFeatureMcpDocs, syncOneFeatureMcpDoc } from "../lib/sync-feature-mcp-docs.mjs";
import {
  syncAllFeatureFolderReadmes,
  syncOneFeatureFolderReadme,
} from "../lib/sync-feature-folder-readme.mjs";
import { listOrderedFeatureModules } from "../lib/sync-readme-features.mjs";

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
function resolveFeatureDirFromRel(rel) {
  const m = rel.match(/^src\/features\/([^/]+)\//);
  return m ? m[1] : null;
}

runHook(() => {
  if (process.env.HARNESS_SKIP_FEATURE_MCP_DOC_SYNC === "1") {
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
  if (!rel || rel.startsWith("..")) {
    emitEmpty();
    return;
  }

  try {
    if (rel === "src/features/index.ts" || rel === "src/features/types.ts") {
      syncAllFeatureMcpDocs(root);
      syncAllFeatureFolderReadmes(root);
    } else {
      const dir = resolveFeatureDirFromRel(rel);
      if (!dir) {
        emitEmpty();
        return;
      }
      const mods = listOrderedFeatureModules(root);
      const mod = mods.find((m) => m.dir === dir);
      if (mod) {
        syncOneFeatureMcpDoc(root, mod);
        syncOneFeatureFolderReadme(root, mod);
      }
    }
  } catch (err) {
    process.stderr.write(`[feature-docs-hook] ${err instanceof Error ? err.message : err}\n`);
  }

  emitEmpty();
}, {});

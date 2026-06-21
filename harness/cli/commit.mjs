#!/usr/bin/env node
/**
 * 确定性提交入口（不依赖自然语言触发词）。
 * 用法: node harness/cli/commit.mjs [提交说明...]
 * 或:   npm run harness:commit -- "feat: xxx"
 *
 * 复用 git-utils（execFileSync 数组参数，无 shell 引号转义问题，跨平台）。
 */
import "../lib/load-harness-env.mjs";
import { resolveHarnessRepoRoot } from "../lib/workspace-root.mjs";
import { git, isGitRepo, hasChanges } from "../lib/git-utils.mjs";

function main() {
  const root = resolveHarnessRepoRoot([], process.env.HARNESS_ROOT || process.cwd());
  const message = process.argv.slice(2).join(" ").trim() || "chore: harness commit";

  if (!isGitRepo(root)) {
    console.error("harness:commit skipped: not a git repo");
    process.exit(0);
  }
  if (!hasChanges(root)) {
    console.error("harness:commit skipped: nothing to commit");
    process.exit(0);
  }

  try {
    git(root, ["add", "-A"]);
    git(root, ["commit", "-m", message]);
    console.error("harness:commit ok");
  } catch (e) {
    console.error(`harness:commit failed: ${e?.message || e}`);
    process.exit(1);
  }
}

main();

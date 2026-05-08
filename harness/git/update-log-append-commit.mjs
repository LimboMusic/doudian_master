#!/usr/bin/env node
/**
 * 由 .githooks/post-commit → harness/git/run-post-commit.mjs 调用：把最近一次 commit 摘要追加到 AGENT_UPDATE_LOG.md
 * 设置 SKIP_UPDATE_LOG=1 可跳过（例如批量脚本）
 */
import { appendFileSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trimEnd();
}

function main() {
  if (process.env.SKIP_UPDATE_LOG === "1") return;

  const root = git(process.cwd(), ["rev-parse", "--show-toplevel"]);
  const logPath = join(root, "AGENT_UPDATE_LOG.md");

  const short = git(root, ["rev-parse", "--short", "HEAD"]);
  const fullHash = git(root, ["rev-parse", "HEAD"]);
  const subject = git(root, ["log", "-1", "--pretty=format:%s"]);
  if (/^chore:\s*sync (UPDATE_LOG|log files)/i.test(subject)) return;
  const body = git(root, ["log", "-1", "--pretty=format:%b"]);
  const commitIso = git(root, ["log", "-1", "--pretty=format:%cI"]);

  const when = commitIso.replace("T", " ").replace(/\+\d{2}:\d{2}$/, "").slice(0, 19);
  const bodyLine = body
    ? body
        .replace(/\r\n/g, "\n")
        .replace(/\\n/g, " ")
        .trim()
        .split("\n")
        .join(" ")
        .replace(/\s+/g, " ")
        .slice(0, 500)
    : "";

  if (!existsSync(logPath)) {
    writeFileSync(
      logPath,
      `# 更新记录\n\n本文件在每次 \`git commit\` 成功后由 \`harness/git/run-post-commit.mjs\` 链追加（需已执行 \`npm run setup:hooks\`）。详见 \`harness/README.md\`。\n\n`,
      "utf8",
    );
  }

  const marker = `<!-- commit ${fullHash} -->`;
  const existing = readFileSync(logPath, "utf8");
  if (existing.includes(marker)) return;

  const bodyBlock = bodyLine ? `\n- **正文**: ${bodyLine}` : "";
  const block = `
## ${when}

${marker}
- **来源**: \`git post-commit\`
- **提交**: \`${short}\`
- **说明**: ${subject.replace(/\s+/g, " ").trim()}${bodyBlock}

`;
  appendFileSync(logPath, block, "utf8");
}

main();
